package com.expensetracker.recurring;

import com.expensetracker.recurring.RecurringDtos.Request;
import com.expensetracker.recurring.RecurringDtos.Response;
import com.expensetracker.security.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/recurring-transactions")
public class RecurringController {

    private final RecurringService service;

    public RecurringController(RecurringService service) {
        this.service = service;
    }

    @GetMapping
    public List<Response> list() {
        return service.list(CurrentUser.id());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Response create(@Valid @RequestBody Request req) {
        return service.create(CurrentUser.id(), req);
    }

    @PutMapping("/{id}")
    public Response update(@PathVariable Long id, @Valid @RequestBody Request req) {
        return service.update(CurrentUser.id(), id, req);
    }

    @PatchMapping("/{id}/pause")
    public Response pause(@PathVariable Long id) {
        return service.pause(CurrentUser.id(), id);
    }

    @PatchMapping("/{id}/resume")
    public Response resume(@PathVariable Long id) {
        return service.resume(CurrentUser.id(), id);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(CurrentUser.id(), id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/run-due")
    public Map<String, Integer> runDue() {
        return Map.of("generated", service.processDueForUser(CurrentUser.id()));
    }
}
