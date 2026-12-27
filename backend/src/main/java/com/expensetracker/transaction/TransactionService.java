package com.expensetracker.transaction;

import com.expensetracker.category.Category;
import com.expensetracker.category.CategoryService;
import com.expensetracker.common.ApiException;
import com.expensetracker.payment.PaymentMethod;
import com.expensetracker.payment.PaymentMethodService;
import com.expensetracker.transaction.TransactionDtos.Request;
import com.expensetracker.transaction.TransactionDtos.Response;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

@Service
@Transactional(readOnly = true)
public class TransactionService {

    private static final Set<String> SORTABLE = Set.of("txnDate", "amount", "createdAt");
    private static final LocalDate MIN_DATE = LocalDate.of(2000, 1, 1);
    private static final LocalDate MAX_DATE = LocalDate.of(2100, 12, 31);

    private final TransactionRepository repo;
    private final CategoryService categories;
    private final PaymentMethodService paymentMethods;

    public TransactionService(TransactionRepository repo, CategoryService categories, PaymentMethodService paymentMethods) {
        this.repo = repo;
        this.categories = categories;
        this.paymentMethods = paymentMethods;
    }

    public Page<Response> list(Long userId, TransactionSpecs.Filter filter, int page, int size, String sort) {
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), parseSort(sort));
        return repo.findAll(TransactionSpecs.of(userId, filter), pageable).map(Response::from);
    }

    /** Streams the full filtered set in stable order for exports, in chunks to bound memory. */
    public List<Response> listAll(Long userId, TransactionSpecs.Filter filter) {
        List<Response> out = new ArrayList<>();
        int page = 0;
        Page<Response> chunk;
        do {
            chunk = repo.findAll(TransactionSpecs.of(userId, filter),
                    PageRequest.of(page++, 1000, parseSort("txnDate,desc"))).map(Response::from);
            out.addAll(chunk.getContent());
        } while (chunk.hasNext());
        return out;
    }

    public Response get(Long userId, Long id) {
        return Response.from(owned(userId, id));
    }

    @Transactional
    public Response create(Long userId, Request req) {
        Transaction t = new Transaction();
        t.setUserId(userId);
        apply(userId, t, req, true);
        return Response.from(repo.save(t));
    }

    @Transactional
    public Response update(Long userId, Long id, Request req) {
        Transaction t = owned(userId, id);
        apply(userId, t, req, false);
        return Response.from(repo.saveAndFlush(t));
    }

    @Transactional
    public void delete(Long userId, Long id) {
        repo.delete(owned(userId, id));
    }

    private Transaction owned(Long userId, Long id) {
        return repo.findByIdAndUserId(id, userId).orElseThrow(() -> ApiException.notFound("Transaction"));
    }

    private void apply(Long userId, Transaction t, Request req, boolean creating) {
        if (req.txnDate().isBefore(MIN_DATE) || req.txnDate().isAfter(MAX_DATE)) {
            throw ApiException.validation("txnDate", "date is out of the supported range");
        }
        // BR-06: references must belong to the caller. A foreign id is reported as a validation failure
        // (AC-04: request rejected, nothing created) without revealing that the record exists.
        Category c = resolve(() -> categories.owned(userId, req.categoryId()), "categoryId", "category not found");
        PaymentMethod p = resolve(() -> paymentMethods.owned(userId, req.paymentMethodId()), "paymentMethodId", "payment method not found");
        // BR-05: category type must match the transaction type.
        if (!c.getType().name().equals(req.type().name())) {
            throw ApiException.validation("categoryId", "category type must match the transaction type");
        }
        // Inactive items remain valid on existing records, but cannot be newly selected.
        boolean categoryChanged = creating || t.getCategory() == null || !t.getCategory().getId().equals(c.getId());
        boolean paymentChanged = creating || t.getPaymentMethod() == null || !t.getPaymentMethod().getId().equals(p.getId());
        if (categoryChanged && !c.isActive()) throw ApiException.validation("categoryId", "category is inactive");
        if (paymentChanged && !p.isActive()) throw ApiException.validation("paymentMethodId", "payment method is inactive");

        t.setType(req.type());
        t.setAmount(req.amount());
        t.setCategory(c);
        t.setPaymentMethod(p);
        t.setTxnDate(req.txnDate());
        t.setDescription(blankToNull(req.description()));
        t.setNotes(blankToNull(req.notes()));
    }

    private static <T> T resolve(java.util.function.Supplier<T> lookup, String field, String message) {
        try {
            return lookup.get();
        } catch (ApiException e) {
            throw ApiException.validation(field, message);
        }
    }

    private static Sort parseSort(String sort) {
        String field = "txnDate";
        Sort.Direction dir = Sort.Direction.DESC;
        if (sort != null && !sort.isBlank()) {
            String[] parts = sort.split(",");
            if (SORTABLE.contains(parts[0].trim())) field = parts[0].trim();
            else throw ApiException.validation("sort", "sort field must be one of " + String.join(", ", SORTABLE));
            if (parts.length > 1 && parts[1].trim().equalsIgnoreCase("asc")) dir = Sort.Direction.ASC;
        }
        return Sort.by(new Sort.Order(dir, field), new Sort.Order(Sort.Direction.DESC, "id"));
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
