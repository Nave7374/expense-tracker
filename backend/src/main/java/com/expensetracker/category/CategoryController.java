package com.expensetracker.category;

import com.expensetracker.category.CategoryService.*;
import com.expensetracker.security.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/categories")
public class CategoryController {

    private final CategoryService service;

    public CategoryController(CategoryService service) {
        this.service = service;
    }

    @GetMapping
    public List<CategoryDto> list(@RequestParam(required = false) CategoryType type,
                                  @RequestParam(defaultValue = "false") boolean includeInactive) {
        return service.list(CurrentUser.id(), type, includeInactive);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CategoryDto create(@Valid @RequestBody CreateRequest req) {
        return service.create(CurrentUser.id(), req);
    }

    @PutMapping("/{id}")
    public CategoryDto rename(@PathVariable Long id, @Valid @RequestBody RenameRequest req) {
        return service.rename(CurrentUser.id(), id, req);
    }

    @PatchMapping("/{id}/status")
    public CategoryDto status(@PathVariable Long id, @Valid @RequestBody StatusRequest req) {
        return service.setActive(CurrentUser.id(), id, req.active());
    }
}
