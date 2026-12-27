package com.expensetracker;

import com.expensetracker.recurring.RecurringRepository;
import com.expensetracker.recurring.RecurringService;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jayway.jsonpath.JsonPath;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** End-to-end API tests mapped to the SRS acceptance scenarios (section 14.2). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiFlowTest {

    private static final String PASSWORD = "Passw0rdX1";

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired RecurringService recurringService;
    @Autowired RecurringRepository recurringRepo;

    // ---------- helpers ----------

    record Session(String token, long userId, Cookie refresh) {}

    private Session register(String email) throws Exception {
        MvcResult r = mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("name", "Test User", "email", email, "password", PASSWORD))))
                .andExpect(status().isCreated()).andReturn();
        String body = r.getResponse().getContentAsString();
        return new Session(JsonPath.read(body, "$.accessToken"), ((Number) JsonPath.read(body, "$.user.id")).longValue(),
                r.getResponse().getCookie("pfm_refresh"));
    }

    private Session newUser() throws Exception {
        return register("u" + UUID.randomUUID().toString().substring(0, 8) + "@example.com");
    }

    private String json(Object o) throws Exception {
        return mapper.writeValueAsString(o);
    }

    private MockHttpServletRequestBuilder auth(MockHttpServletRequestBuilder b, Session s) {
        return b.header("Authorization", "Bearer " + s.token());
    }

    private long firstId(Session s, String url) throws Exception {
        String body = mvc.perform(auth(get(url), s)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$[0].id")).longValue();
    }

    private long expenseCategory(Session s) throws Exception { return firstId(s, "/api/categories?type=EXPENSE"); }

    private long incomeCategory(Session s) throws Exception { return firstId(s, "/api/categories?type=INCOME"); }

    private long payment(Session s) throws Exception { return firstId(s, "/api/payment-methods"); }

    private long createTxn(Session s, String type, String amount, long categoryId, String date, String description) throws Exception {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("type", type);
        m.put("amount", new java.math.BigDecimal(amount));
        m.put("categoryId", categoryId);
        m.put("paymentMethodId", payment(s));
        m.put("txnDate", date);
        m.put("description", description);
        String body = mvc.perform(auth(post("/api/transactions"), s).contentType(MediaType.APPLICATION_JSON).content(json(m)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }

    // ---------- AC-01 / authentication ----------

    @Test
    void ac01_registerLoginRefreshLogout() throws Exception {
        String email = "auth" + UUID.randomUUID().toString().substring(0, 8) + "@example.com";
        Session s = register(email);
        assertThat(s.refresh()).isNotNull();
        assertThat(s.refresh().isHttpOnly()).isTrue();

        mvc.perform(auth(get("/api/users/me"), s)).andExpect(status().isOk()).andExpect(jsonPath("$.email").value(email));

        // login works and a wrong password is rejected without revealing which part was wrong
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", email, "password", PASSWORD))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.accessToken").isNotEmpty());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", email, "password", "wrong-Passw0rd"))))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));

        // refresh needs the custom header (CSRF defence)
        mvc.perform(post("/api/auth/refresh").cookie(s.refresh())).andExpect(status().isForbidden());

        MvcResult refreshed = mvc.perform(post("/api/auth/refresh").cookie(s.refresh()).header("X-Requested-With", "XMLHttpRequest"))
                .andExpect(status().isOk()).andReturn();
        Cookie rotated = refreshed.getResponse().getCookie("pfm_refresh");
        assertThat(rotated).isNotNull();
        assertThat(rotated.getValue()).isNotEqualTo(s.refresh().getValue());

        // logout revokes the rotated token
        mvc.perform(post("/api/auth/logout").cookie(rotated).header("X-Requested-With", "XMLHttpRequest")).andExpect(status().isNoContent());
        mvc.perform(post("/api/auth/refresh").cookie(rotated).header("X-Requested-With", "XMLHttpRequest")).andExpect(status().isUnauthorized());
    }

    @Test
    void duplicateEmailAndWeakPasswordAreRejected() throws Exception {
        Session s = newUser();
        String email = JsonPath.read(mvc.perform(auth(get("/api/users/me"), s)).andReturn().getResponse().getContentAsString(), "$.email");
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("name", "X", "email", email.toUpperCase(), "password", PASSWORD))))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("EMAIL_ALREADY_REGISTERED"));
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("name", "X", "email", "weak@example.com", "password", "short"))))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fieldErrors[0].field").value("password"));
    }

    @Test
    void protectedEndpointsRequireAuthentication() throws Exception {
        mvc.perform(get("/api/transactions")).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
        mvc.perform(get("/api/transactions").header("Authorization", "Bearer not.a.jwt")).andExpect(status().isUnauthorized());
    }

    @Test
    void reusedRefreshTokenRevokesTheWholeFamilyOfSessions() throws Exception {
        Session s = newUser();
        MvcResult first = mvc.perform(post("/api/auth/refresh").cookie(s.refresh()).header("X-Requested-With", "x")).andExpect(status().isOk()).andReturn();
        Cookie newest = first.getResponse().getCookie("pfm_refresh");
        // Replaying the original (already rotated) token is rejected...
        mvc.perform(post("/api/auth/refresh").cookie(s.refresh()).header("X-Requested-With", "x")).andExpect(status().isUnauthorized());
        // ...and the newer token still works because the replay happened inside the short grace window.
        mvc.perform(post("/api/auth/refresh").cookie(newest).header("X-Requested-With", "x")).andExpect(status().isOk());
    }

    // ---------- AC-02 / AC-05 / AC-06 transactions + dashboard ----------

    @Test
    void ac02_ac05_ac06_transactionsFlowIntoDashboardAndReports() throws Exception {
        Session s = newUser();
        long exp = expenseCategory(s);
        long inc = incomeCategory(s);
        long salary = createTxn(s, "INCOME", "50000.00", inc, "2026-03-01", "Salary");
        long lunch = createTxn(s, "EXPENSE", "1250.50", exp, "2026-03-10", "Lunch");
        createTxn(s, "EXPENSE", "700.00", exp, "2026-04-02", "April expense");   // outside the March range

        mvc.perform(auth(get("/api/dashboard/summary?from=2026-03-01&to=2026-03-31"), s))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalIncome").value(50000.00))
                .andExpect(jsonPath("$.totalExpense").value(1250.50))
                .andExpect(jsonPath("$.net").value(48749.50))
                .andExpect(jsonPath("$.expenseByCategory[0].amount").value(1250.50))
                .andExpect(jsonPath("$.recentTransactions.length()").value(2));

        // AC-06: editing a transaction is reflected consistently
        Map<String, Object> upd = new LinkedHashMap<>();
        upd.put("type", "EXPENSE");
        upd.put("amount", new java.math.BigDecimal("2000.00"));
        upd.put("categoryId", exp);
        upd.put("paymentMethodId", payment(s));
        upd.put("txnDate", "2026-03-11");
        mvc.perform(auth(put("/api/transactions/" + lunch), s).contentType(MediaType.APPLICATION_JSON).content(json(upd)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.amount").value(2000.00));
        mvc.perform(auth(get("/api/reports/period?from=2026-03-01&to=2026-03-31"), s))
                .andExpect(jsonPath("$.totalExpense").value(2000.00))
                .andExpect(jsonPath("$.monthlyTrend[0].month").value("2026-03"))
                .andExpect(jsonPath("$.net").value(48000.00));

        // BR-03 amount must be > 0; BR-05 category type must match
        upd.put("amount", new java.math.BigDecimal("0"));
        mvc.perform(auth(put("/api/transactions/" + lunch), s).contentType(MediaType.APPLICATION_JSON).content(json(upd)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.fieldErrors[0].field").value("amount"));
        upd.put("amount", new java.math.BigDecimal("10"));
        upd.put("categoryId", inc);
        mvc.perform(auth(put("/api/transactions/" + lunch), s).contentType(MediaType.APPLICATION_JSON).content(json(upd)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.fieldErrors[0].field").value("categoryId"));

        // filters, search and pagination
        mvc.perform(auth(get("/api/transactions?type=INCOME"), s)).andExpect(jsonPath("$.totalElements").value(1));
        mvc.perform(auth(get("/api/transactions?q=SALAR"), s)).andExpect(jsonPath("$.totalElements").value(1));
        mvc.perform(auth(get("/api/transactions?size=1&page=1&sort=amount,desc"), s))
                .andExpect(jsonPath("$.content.length()").value(1)).andExpect(jsonPath("$.totalPages").value(3));
        mvc.perform(auth(get("/api/transactions?sort=password,asc"), s)).andExpect(status().isBadRequest());

        mvc.perform(auth(delete("/api/transactions/" + salary), s)).andExpect(status().isNoContent());
        mvc.perform(auth(get("/api/transactions/" + salary), s)).andExpect(status().isNotFound());
    }

    // ---------- AC-03 / AC-04 isolation ----------

    @Test
    void ac03_ac04_usersCannotTouchEachOthersData() throws Exception {
        Session a = newUser();
        Session b = newUser();
        long aTxn = createTxn(a, "EXPENSE", "100.00", expenseCategory(a), "2026-03-05", "A private");

        // AC-03: B asks for A's record -> 404, never 403, never the data
        mvc.perform(auth(get("/api/transactions/" + aTxn), b)).andExpect(status().isNotFound());
        mvc.perform(auth(delete("/api/transactions/" + aTxn), b)).andExpect(status().isNotFound());
        mvc.perform(auth(get("/api/transactions"), b)).andExpect(jsonPath("$.totalElements").value(0));

        // AC-04: B submits A's category / payment method
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("type", "EXPENSE");
        m.put("amount", new java.math.BigDecimal("5.00"));
        m.put("categoryId", expenseCategory(a));
        m.put("paymentMethodId", payment(b));
        m.put("txnDate", "2026-03-05");
        mvc.perform(auth(post("/api/transactions"), b).contentType(MediaType.APPLICATION_JSON).content(json(m)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.fieldErrors[0].field").value("categoryId"));
        m.put("categoryId", expenseCategory(b));
        m.put("paymentMethodId", payment(a));
        mvc.perform(auth(post("/api/transactions"), b).contentType(MediaType.APPLICATION_JSON).content(json(m)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.fieldErrors[0].field").value("paymentMethodId"));
        mvc.perform(auth(get("/api/transactions"), b)).andExpect(jsonPath("$.totalElements").value(0));

        // the same holds for categories
        mvc.perform(auth(patch("/api/categories/" + expenseCategory(a) + "/status"), b)
                .contentType(MediaType.APPLICATION_JSON).content("{\"active\":false}")).andExpect(status().isNotFound());
    }

    // ---------- categories: BR-09 ----------

    @Test
    void deactivatedCategoryKeepsHistoryButCannotBeUsedForNewTransactions() throws Exception {
        Session s = newUser();
        long exp = expenseCategory(s);
        createTxn(s, "EXPENSE", "10.00", exp, "2026-03-05", "old");
        mvc.perform(auth(patch("/api/categories/" + exp + "/status"), s).contentType(MediaType.APPLICATION_JSON)
                .content("{\"active\":false}")).andExpect(status().isOk()).andExpect(jsonPath("$.active").value(false));
        mvc.perform(auth(get("/api/transactions"), s)).andExpect(jsonPath("$.content[0].categoryId").value(exp));
        Map<String, Object> m = Map.of("type", "EXPENSE", "amount", 1, "categoryId", exp, "paymentMethodId", payment(s), "txnDate", "2026-03-06");
        mvc.perform(auth(post("/api/transactions"), s).contentType(MediaType.APPLICATION_JSON).content(json(m)))
                .andExpect(status().isBadRequest());
        mvc.perform(auth(post("/api/categories"), s).contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Other\",\"type\":\"EXPENSE\"}")).andExpect(status().isConflict());
    }

    // ---------- AC-07 budgets ----------

    @Test
    void ac07_budgetUsageIsCalculatedFromExpensesInThatCalendarMonthOnly() throws Exception {
        Session s = newUser();
        long exp = expenseCategory(s);
        createTxn(s, "EXPENSE", "300.00", exp, "2026-03-31", "last day of March");
        createTxn(s, "EXPENSE", "999.00", exp, "2026-04-01", "first day of April");   // different month
        createTxn(s, "INCOME", "5000.00", incomeCategory(s), "2026-03-15", "income is not spending");

        mvc.perform(auth(post("/api/budgets"), s).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"year\":2026,\"month\":3,\"amount\":1000}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.spent").value(300.00))
                .andExpect(jsonPath("$.remaining").value(700.00)).andExpect(jsonPath("$.percentUsed").value(30.0));

        mvc.perform(auth(post("/api/category-budgets"), s).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":" + exp + ",\"year\":2026,\"month\":3,\"amount\":200}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.remaining").value(-100.00));   // over budget is visible

        mvc.perform(auth(get("/api/category-budgets?year=2026&month=3"), s)).andExpect(jsonPath("$.length()").value(1));
        mvc.perform(auth(get("/api/budgets?year=2026&month=5"), s)).andExpect(jsonPath("$.amount").doesNotExist());

        // income categories cannot be budgeted
        mvc.perform(auth(post("/api/category-budgets"), s).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryId\":" + incomeCategory(s) + ",\"year\":2026,\"month\":3,\"amount\":200}"))
                .andExpect(status().isBadRequest());
    }

    // ---------- savings ----------

    @Test
    void savingsProgressComesFromContributionHistory() throws Exception {
        Session s = newUser();
        String target = LocalDate.now().plusYears(1).toString();
        String body = mvc.perform(auth(post("/api/savings-goals"), s).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Laptop\",\"targetAmount\":1000,\"targetDate\":\"" + target + "\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        long id = ((Number) JsonPath.read(body, "$.id")).longValue();

        mvc.perform(auth(post("/api/savings-goals/" + id + "/contributions"), s).contentType(MediaType.APPLICATION_JSON)
                .content("{\"amount\":250,\"contributionDate\":\"2026-03-01\"}")).andExpect(status().isCreated());
        mvc.perform(auth(get("/api/savings-goals"), s)).andExpect(jsonPath("$[0].savedAmount").value(250.00))
                .andExpect(jsonPath("$[0].progressPercent").value(25.0)).andExpect(jsonPath("$[0].remainingAmount").value(750.00));

        mvc.perform(auth(patch("/api/savings-goals/" + id + "/status"), s).contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"PAUSED\"}")).andExpect(status().isOk());
        mvc.perform(auth(post("/api/savings-goals/" + id + "/contributions"), s).contentType(MediaType.APPLICATION_JSON)
                .content("{\"amount\":10,\"contributionDate\":\"2026-03-02\"}")).andExpect(status().isBadRequest());

        Session other = newUser();
        mvc.perform(auth(get("/api/savings-goals/" + id + "/contributions"), other)).andExpect(status().isNotFound());
    }

    // ---------- AC-08 recurring idempotency ----------

    @Test
    void ac08_recurringExecutionIsIdempotent() throws Exception {
        Session s = newUser();
        Map<String, Object> req = new LinkedHashMap<>();
        req.put("type", "EXPENSE");
        req.put("amount", new java.math.BigDecimal("499.00"));
        req.put("categoryId", expenseCategory(s));
        req.put("paymentMethodId", payment(s));
        req.put("description", "Streaming");
        req.put("frequency", "MONTHLY");
        req.put("startDate", "2026-01-15");
        String body = mvc.perform(auth(post("/api/recurring-transactions"), s).contentType(MediaType.APPLICATION_JSON).content(json(req)))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.nextRunDate").value("2026-01-15")).andReturn().getResponse().getContentAsString();
        long id = ((Number) JsonPath.read(body, "$.id")).longValue();

        LocalDate today = LocalDate.of(2026, 3, 20);
        assertThat(recurringService.processDue(s.userId(), today)).isEqualTo(3);     // 15 Jan, 15 Feb, 15 Mar
        assertThat(recurringService.processDue(s.userId(), today)).isZero();         // second run: nothing new

        // Simulate a retry / competing worker that replays an already-executed occurrence.
        var r = recurringRepo.findById(id).orElseThrow();
        r.setNextRunDate(LocalDate.of(2026, 1, 15));
        recurringRepo.saveAndFlush(r);
        assertThat(recurringService.processDue(s.userId(), today)).isZero();

        mvc.perform(auth(get("/api/transactions?q=Streaming"), s)).andExpect(jsonPath("$.totalElements").value(3));
        mvc.perform(auth(get("/api/recurring-transactions"), s)).andExpect(jsonPath("$[0].nextRunDate").value("2026-04-15"));
    }

    // ---------- AC-09 export ----------

    @Test
    void ac09_exportContainsOnlyTheCallersRecordsAndNeutralisesFormulas() throws Exception {
        Session a = newUser();
        Session b = newUser();
        createTxn(a, "EXPENSE", "11.00", expenseCategory(a), "2026-03-05", "=cmd|' /C calc'!A0");
        createTxn(b, "EXPENSE", "22.00", expenseCategory(b), "2026-03-06", "B secret");

        MvcResult r = mvc.perform(auth(get("/api/reports/export/transactions?from=2026-03-01&to=2026-03-31"), a))
                .andExpect(status().isOk()).andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("attachment")))
                .andReturn();
        String csv = r.getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        assertThat(csv).contains("11.00").doesNotContain("B secret").doesNotContain("22.00");
        assertThat(csv).contains("'=cmd");   // formula prefix neutralised
        mvc.perform(auth(get("/api/reports/export/summary?from=2026-03-01&to=2026-03-31"), a)).andExpect(status().isOk());
    }

    // ---------- profile / password ----------

    @Test
    void profileUpdateAndPasswordChange() throws Exception {
        Session s = newUser();
        mvc.perform(auth(put("/api/users/me"), s).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"New Name\",\"currency\":\"USD\",\"dateFormat\":\"yyyy-MM-dd\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.currency").value("USD"));
        mvc.perform(auth(put("/api/users/me"), s).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"N\",\"currency\":\"ZZZ\",\"dateFormat\":\"yyyy-MM-dd\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(auth(post("/api/users/me/password"), s).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"nope-Passw0rd\",\"newPassword\":\"Newpass123\"}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(auth(post("/api/users/me/password"), s).contentType(MediaType.APPLICATION_JSON).cookie(s.refresh())
                        .content("{\"currentPassword\":\"" + PASSWORD + "\",\"newPassword\":\"Newpass123\"}"))
                .andExpect(status().isNoContent());
    }

    @Test
    void errorResponsesNeverLeakInternals() throws Exception {
        Session s = newUser();
        MvcResult r = mvc.perform(auth(post("/api/transactions"), s).contentType(MediaType.APPLICATION_JSON).content("{not json"))
                .andExpect(status().isBadRequest()).andReturn();
        String body = r.getResponse().getContentAsString();
        assertThat(body).contains("requestId").doesNotContain("Exception").doesNotContain("at com.");
        mvc.perform(get("/actuator/health")).andExpect(status().isOk());
    }
}
