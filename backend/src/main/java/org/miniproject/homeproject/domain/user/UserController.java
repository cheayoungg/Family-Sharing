package org.miniproject.homeproject.domain.user;

import java.util.List;

import org.miniproject.homeproject.domain.user.dto.UserResponse;
import org.miniproject.homeproject.global.response.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

@Tag(name = "가족 구성원")
@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

	private final UserService userService;

	@Operation(summary = "가족 구성원 목록 (담당자 선택용)")
	@GetMapping
	public ResponseEntity<ApiResponse<List<UserResponse>>> getUsers() {
		return ResponseEntity.ok(ApiResponse.success(userService.getUsers()));
	}
}
