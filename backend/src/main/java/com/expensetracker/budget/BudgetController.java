package com.expensetracker.budget;

import com.expensetracker.budget.BudgetDtos.*;
import com.expensetracker.security.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
public class BudgetController {

    private final BudgetService service;

    public BudgetController(BudgetService service) {
        this.service = service;
    }

    @GetMapping("/api/budgets")
    public BudgetUsage get(@RequestParam int year, @RequestParam int month) {
        return service.usage(CurrentUser.id(), year, month);
    }

    @PostMapping("/api/budgets")
    public BudgetUsage upsert(@Valid @RequestBody BudgetRequest req) {
        return service.upsert(CurrentUser.id(), req);
    }

    @DeleteMapping("/api/budgets/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(CurrentUser.id(), id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/api/category-budgets")
    public List<CategoryBudgetUsage> listCategory(@RequestParam int year, @RequestParam int month) {
        return service.categoryUsage(CurrentUser.id(), year, month);
    }

    @PostMapping("/api/category-budgets")
    public CategoryBudgetUsage upsertCategory(@Valid @RequestBody CategoryBudgetRequest req) {
        return service.upsertCategory(CurrentUser.id(), req);
    }

    @DeleteMapping("/api/category-budgets/{id}")
    public ResponseEntity<Void> deleteCategory(@PathVariable Long id) {
        service.deleteCategory(CurrentUser.id(), id);
        return ResponseEntity.noContent().build();
    }
}
