package org.miniproject.homeproject.domain.user;

import java.util.List;

import org.miniproject.homeproject.domain.user.dto.UserResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class UserService {

	private final UserRepository userRepository;

	/**
	 * 탈퇴하지 않은 가족 구성원 전체. 가입 순.
	 */
	@Transactional(readOnly = true)
	public List<UserResponse> getUsers() {
		return userRepository.findAllByDeletedAtIsNullOrderByIdAsc().stream()
				.map(UserResponse::from)
				.toList();
	}
}
