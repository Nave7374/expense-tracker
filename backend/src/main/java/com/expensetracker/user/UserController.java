package com.expensetracker.user;

import com.expensetracker.config.AppProperties;
import com.expensetracker.security.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users/me")
public class UserController {

    private final UserService service;
    private final AppProperties props;

    public UserController(UserService service, AppProperties props) {
        this.service = service;
        this.props = props;
    }

    @GetMapping
    public UserDto me() {
        return service.get(CurrentUser.id());
    }

    @PutMapping
    public UserDto update(@Valid @RequestBody UserService.UpdateProfileRequest req) {
        return service.update(CurrentUser.id(), req);
    }

    @PostMapping("/password")
    public ResponseEntity<Void> changePassword(@Valid @RequestBody UserService.ChangePasswordRequest req,
                                               @CookieValue(name = "${app.cookie.name}", required = false) String refresh) {
        service.changePassword(CurrentUser.id(), req, refresh);
        return ResponseEntity.noContent().build();
    }
}
