package org.miniproject.homeproject.domain.user;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDateTime;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.miniproject.homeproject.global.security.JwtTokenProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@Testcontainers
@AutoConfigureMockMvc
@SpringBootTest(properties = {
		"spring.jpa.hibernate.ddl-auto=create",
		"jwt.secret=test-only-secret-for-user-api-test-32-bytes-min",
		"jwt.expiration=3600000"
})
class UserApiTest {

	@Container
	@ServiceConnection
	static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JwtTokenProvider jwtTokenProvider;

	@Autowired
	private UserRepository userRepository;

	@AfterEach
	void tearDown() {
		userRepository.deleteAllInBatch();
	}

	@Test
	void 탈퇴하지_않은_구성원을_가입_순으로_돌려준다() throws Exception {
		User mom = saveUser("엄마", "mom@example.com", Role.OWNER);
		User dad = saveUser("아빠", "dad@example.com", Role.MEMBER);
		User left = saveUser("탈퇴", "left@example.com", Role.MEMBER);
		left.markDeleted(LocalDateTime.now());
		userRepository.save(left);
		saveUser("딸", "daughter@example.com", Role.MEMBER);

		mockMvc.perform(get("/api/users")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + jwtTokenProvider.createAccessToken(dad)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.success").value(true))
				.andExpect(jsonPath("$.data[*].name").value(contains("엄마", "아빠", "딸")))
				.andExpect(jsonPath("$.data[0].id").value(mom.getId()))
				.andExpect(jsonPath("$.data[0].role").value("OWNER"))
				// 이메일·비밀번호는 내려주지 않는다
				.andExpect(jsonPath("$.data[0]").value(not(hasKey("email"))))
				.andExpect(jsonPath("$.data[0]").value(not(hasKey("password"))));
	}

	@Test
	void 토큰이_없으면_401() throws Exception {
		mockMvc.perform(get("/api/users"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.error.code").value("UNAUTHORIZED"));
	}

	private User saveUser(String name, String email, Role role) {
		return userRepository.save(User.builder().name(name).email(email).password("encoded").role(role).build());
	}
}
