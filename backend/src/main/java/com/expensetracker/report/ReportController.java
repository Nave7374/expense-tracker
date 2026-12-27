package com.expensetracker.report;

import com.expensetracker.common.ApiException;
import com.expensetracker.dashboard.DashboardService;
import com.expensetracker.report.ReportDtos.Report;
import com.expensetracker.security.CurrentUser;
import com.expensetracker.transaction.TransactionService;
import com.expensetracker.transaction.TransactionSpecs;
import com.expensetracker.transaction.TransactionType;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@RestController
@RequestMapping("/api/reports")
public class ReportController {

    private static final MediaType CSV = new MediaType("text", "csv", java.nio.charset.StandardCharsets.UTF_8);

    private final ReportService reports;
    private final TransactionService transactions;

    public ReportController(ReportService reports, TransactionService transactions) {
        this.reports = reports;
        this.transactions = transactions;
    }

    @GetMapping("/period")
    public Report period(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                         @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return reports.period(CurrentUser.id(), from, to);
    }

    @GetMapping("/yearly")
    public Report yearly(@RequestParam int year, @RequestParam(defaultValue = "CALENDAR") ReportService.Basis basis) {
        if (year < 2000 || year > 2100) throw ApiException.validation("year", "out of supported range");
        return reports.yearly(CurrentUser.id(), year, basis);
    }

    @GetMapping("/export/transactions")
    public ResponseEntity<byte[]> exportTransactions(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) TransactionType type,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) Long paymentMethodId,
            @RequestParam(required = false) String q) {
        DashboardService.requireRange(from, to);
        var filter = new TransactionSpecs.Filter(from, to, type, categoryId, paymentMethodId, q);
        CsvWriter csv = new CsvWriter().row(List.of("Date", "Type", "Category", "Payment method", "Amount", "Description", "Notes"));
        // The query is scoped to the authenticated user inside TransactionSpecs, so exports can never include other users' data.
        transactions.listAll(CurrentUser.id(), filter).forEach(t -> csv.row(java.util.Arrays.asList(
                t.txnDate(), t.type(), t.categoryName(), t.paymentMethodName(), t.amount(), t.description(), t.notes())));
        return csv(csv, "transactions_" + from + "_to_" + to + ".csv");
    }

    @GetMapping("/export/summary")
    public ResponseEntity<byte[]> exportSummary(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        Report r = reports.period(CurrentUser.id(), from, to);
        CsvWriter csv = new CsvWriter().row(List.of("Section", "Label", "Income", "Expense", "Net / Amount"));
        csv.row(java.util.Arrays.asList("Totals", from + " to " + to, r.totalIncome(), r.totalExpense(), r.net()));
        r.expenseByCategory().forEach(c -> csv.row(java.util.Arrays.asList("Expense by category", c.categoryName(), null, c.amount(), c.percent() + "%")));
        r.incomeByCategory().forEach(c -> csv.row(java.util.Arrays.asList("Income by category", c.categoryName(), c.amount(), null, c.percent() + "%")));
        r.monthlyTrend().forEach(m -> csv.row(new ArrayList<>(java.util.Arrays.asList("Monthly trend", m.month(), m.income(), m.expense(), m.net()))));
        r.budgetVsActual().forEach(b -> csv.row(java.util.Arrays.asList("Budget vs actual", b.month(), b.budget(), b.spent(), null)));
        return csv(csv, "summary_" + from + "_to_" + to + ".csv");
    }

    private static ResponseEntity<byte[]> csv(CsvWriter csv, String filename) {
        return ResponseEntity.ok()
                .contentType(CSV)
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(filename).build().toString())
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(csv.toBytes());
    }
}
