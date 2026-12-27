package com.expensetracker.payment;

import com.expensetracker.category.CategoryService.StatusRequest;
import com.expensetracker.payment.PaymentMethodService.*;
import com.expensetracker.security.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/payment-methods")
public class PaymentMethodController {

    private final PaymentMethodService service;

    public PaymentMethodController(PaymentMethodService service) {
        this.service = service;
    }

    @GetMapping
    public List<PaymentMethodDto> list(@RequestParam(defaultValue = "false") boolean includeInactive) {
        return service.list(CurrentUser.id(), includeInactive);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PaymentMethodDto create(@Valid @RequestBody NameRequest req) {
        return service.create(CurrentUser.id(), req);
    }

    @PutMapping("/{id}")
    public PaymentMethodDto rename(@PathVariable Long id, @Valid @RequestBody NameRequest req) {
        return service.rename(CurrentUser.id(), id, req);
    }

    @PatchMapping("/{id}/status")
    public PaymentMethodDto status(@PathVariable Long id, @Valid @RequestBody StatusRequest req) {
        return service.setActive(CurrentUser.id(), id, req);
    }
}
