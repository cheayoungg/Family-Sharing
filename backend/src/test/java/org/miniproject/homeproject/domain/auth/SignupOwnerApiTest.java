package org.miniproject.homeproject.domain.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.miniproject.homeproject.domain.invitecode.InviteCodeRepository;
import org.miniproject.homeproject.domain.user.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@Testcontainers
@AutoConfigureMockMvc
@SpringBootTest(properties = {
		"spring.jpa.hibernate.ddl-auto=create",
		"jwt.secret=test-only-secret-for-signup-owner-api-test-32-bytes",
		"jwt.expiration=3600000"
})
class SignupOwnerApiTest {

	@Container
	@ServiceConnection
	static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private InviteCodeRepository inviteCodeRepository;

	@Autowired
	private UserRepository userRepository;

	@AfterEach
	void tearDown() {
		// 초대코드가 사용자를 참조하므로 먼저 지운다
		inviteCodeRepository.deleteAllInBatch();
		userRepository.deleteAllInBatch();
	}

	@Test
	void 가족_인원은_20명까지_가능하다() throws Exception {
		signupOwner("20")
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.data.inviteCode.maxUses").value(19));
	}

	@Test
	void 가족_인원이_20명을_넘으면_400이고_가입되지_않는다() throws Exception {
		for (String familySize : new String[] {"21", String.valueOf(Integer.MAX_VALUE)}) {
			signupOwner(familySize)
					.andExpect(status().isBadRequest())
					.andExpect(jsonPath("$.error.code").value("INVALID_INPUT"));
		}
		assertThat(userRepository.count()).isZero();
		assertThat(inviteCodeRepository.count()).isZero();
	}

	private ResultActions signupOwner(String familySize) throws Exception {
		return mockMvc.perform(post("/api/auth/signup-owner")
				.contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"name":"엄마","email":"mom@example.com","password":"password123","familySize":%s}
						""".formatted(familySize)));
	}
}
