package com.expensetracker.savings;

import com.expensetracker.savings.SavingsDtos.*;
import com.expensetracker.security.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/savings-goals")
public class SavingsController {

    private final SavingsService service;

    public SavingsController(SavingsService service) {
        this.service = service;
    }

    @GetMapping
    public List<GoalResponse> list(@RequestParam(required = false) GoalStatus status) {
        return service.list(CurrentUser.id(), status);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public GoalResponse create(@Valid @RequestBody GoalRequest req) {
        return service.create(CurrentUser.id(), req);
    }

    @PutMapping("/{id}")
    public GoalResponse update(@PathVariable Long id, @Valid @RequestBody GoalRequest req) {
        return service.update(CurrentUser.id(), id, req);
    }

    @PatchMapping("/{id}/status")
    public GoalResponse status(@PathVariable Long id, @Valid @RequestBody StatusRequest req) {
        return service.setStatus(CurrentUser.id(), id, req.status());
    }

    @GetMapping("/{id}/contributions")
    public List<ContributionResponse> contributions(@PathVariable Long id) {
        return service.listContributions(CurrentUser.id(), id);
    }

    @PostMapping("/{id}/contributions")
    @ResponseStatus(HttpStatus.CREATED)
    public ContributionResponse contribute(@PathVariable Long id, @Valid @RequestBody ContributionRequest req) {
        return service.contribute(CurrentUser.id(), id, req);
    }

    @DeleteMapping("/{id}/contributions/{contributionId}")
    public ResponseEntity<Void> deleteContribution(@PathVariable Long id, @PathVariable Long contributionId) {
        service.deleteContribution(CurrentUser.id(), id, contributionId);
        return ResponseEntity.noContent().build();
    }
}
