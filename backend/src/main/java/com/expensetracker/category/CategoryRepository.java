package com.expensetracker.category;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface CategoryRepository extends JpaRepository<Category, Long> {

    Optional<Category> findByIdAndUserId(Long id, Long userId);

    boolean existsByUserIdAndTypeAndNameIgnoreCase(Long userId, CategoryType type, String name);

    @Query("select c from Category c where c.userId = :userId and (:type is null or c.type = :type) "
            + "and (:includeInactive = true or c.active = true) order by c.type, lower(c.name)")
    List<Category> search(@Param("userId") Long userId, @Param("type") CategoryType type,
                          @Param("includeInactive") boolean includeInactive);
}
