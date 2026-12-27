package com.expensetracker.category;

import com.expensetracker.common.ApiException;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class CategoryService {

    public record CategoryDto(Long id, String name, CategoryType type, boolean active) {
        static CategoryDto from(Category c) {
            return new CategoryDto(c.getId(), c.getName(), c.getType(), c.isActive());
        }
    }

    public record CreateRequest(@NotBlank @Size(max = 60) String name, @NotNull CategoryType type) {}

    public record RenameRequest(@NotBlank @Size(max = 60) String name) {}

    public record StatusRequest(@NotNull Boolean active) {}

    static final List<String> DEFAULT_EXPENSE = List.of("Food & Dining", "Groceries", "Rent", "Utilities", "Transport",
            "Fuel", "Shopping", "Health", "Entertainment", "Education", "Travel", "Insurance", "EMI & Loans",
            "Subscriptions", "Other");
    static final List<String> DEFAULT_INCOME = List.of("Salary", "Freelance", "Business", "Interest",
            "Investment Returns", "Gift", "Refund", "Other");

    private final CategoryRepository repo;

    public CategoryService(CategoryRepository repo) {
        this.repo = repo;
    }

    @Transactional
    public void seedDefaults(Long userId) {
        DEFAULT_EXPENSE.forEach(n -> repo.save(new Category(userId, n, CategoryType.EXPENSE)));
        DEFAULT_INCOME.forEach(n -> repo.save(new Category(userId, n, CategoryType.INCOME)));
    }

    public List<CategoryDto> list(Long userId, CategoryType type, boolean includeInactive) {
        return repo.search(userId, type, includeInactive).stream().map(CategoryDto::from).toList();
    }

    @Transactional
    public CategoryDto create(Long userId, CreateRequest req) {
        String name = req.name().trim();
        if (repo.existsByUserIdAndTypeAndNameIgnoreCase(userId, req.type(), name)) {
            throw ApiException.conflict("A category with this name already exists");
        }
        return CategoryDto.from(repo.save(new Category(userId, name, req.type())));
    }

    @Transactional
    public CategoryDto rename(Long userId, Long id, RenameRequest req) {
        Category c = owned(userId, id);
        String name = req.name().trim();
        if (!c.getName().equalsIgnoreCase(name)
                && repo.existsByUserIdAndTypeAndNameIgnoreCase(userId, c.getType(), name)) {
            throw ApiException.conflict("A category with this name already exists");
        }
        c.setName(name);
        return CategoryDto.from(c);
    }

    @Transactional
    public CategoryDto setActive(Long userId, Long id, boolean active) {
        Category c = owned(userId, id);
        c.setActive(active);
        return CategoryDto.from(c);
    }

    /** Ownership-checked lookup shared by other modules (BR-02, BR-06). Foreign ids look like missing ids. */
    public Category owned(Long userId, Long id) {
        return repo.findByIdAndUserId(id, userId).orElseThrow(() -> ApiException.notFound("Category"));
    }
}
