package com.expensetracker.payment;

import com.expensetracker.common.ApiException;
import com.expensetracker.category.CategoryService.StatusRequest;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class PaymentMethodService {

    public record PaymentMethodDto(Long id, String name, boolean active) {
        static PaymentMethodDto from(PaymentMethod p) {
            return new PaymentMethodDto(p.getId(), p.getName(), p.isActive());
        }
    }

    public record NameRequest(@NotBlank @Size(max = 60) String name) {}

    static final List<String> DEFAULTS = List.of("Cash", "UPI", "Debit Card", "Credit Card", "Bank Transfer");

    private final PaymentMethodRepository repo;

    public PaymentMethodService(PaymentMethodRepository repo) {
        this.repo = repo;
    }

    @Transactional
    public void seedDefaults(Long userId) {
        DEFAULTS.forEach(n -> repo.save(new PaymentMethod(userId, n)));
    }

    public List<PaymentMethodDto> list(Long userId, boolean includeInactive) {
        return repo.search(userId, includeInactive).stream().map(PaymentMethodDto::from).toList();
    }

    @Transactional
    public PaymentMethodDto create(Long userId, NameRequest req) {
        String name = req.name().trim();
        if (repo.existsByUserIdAndNameIgnoreCase(userId, name)) {
            throw ApiException.conflict("A payment method with this name already exists");
        }
        return PaymentMethodDto.from(repo.save(new PaymentMethod(userId, name)));
    }

    @Transactional
    public PaymentMethodDto rename(Long userId, Long id, NameRequest req) {
        PaymentMethod p = owned(userId, id);
        String name = req.name().trim();
        if (!p.getName().equalsIgnoreCase(name) && repo.existsByUserIdAndNameIgnoreCase(userId, name)) {
            throw ApiException.conflict("A payment method with this name already exists");
        }
        p.setName(name);
        return PaymentMethodDto.from(p);
    }

    @Transactional
    public PaymentMethodDto setActive(Long userId, Long id, StatusRequest req) {
        PaymentMethod p = owned(userId, id);
        p.setActive(req.active());
        return PaymentMethodDto.from(p);
    }

    public PaymentMethod owned(Long userId, Long id) {
        return repo.findByIdAndUserId(id, userId).orElseThrow(() -> ApiException.notFound("Payment method"));
    }
}
