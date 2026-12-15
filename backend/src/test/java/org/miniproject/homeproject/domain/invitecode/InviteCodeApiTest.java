package org.miniproject.homeproject.domain.invitecode;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDateTime;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.miniproject.homeproject.domain.user.Role;
import org.miniproject.homeproject.domain.user.User;
import org.miniproject.homeproject.domain.user.UserRepository;
import org.miniproject.homeproject.global.security.JwtTokenProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.HttpHeaders;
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
		"jwt.secret=test-only-secret-for-invite-code-api-test-32-bytes",
		"jwt.expiration=3600000"
})
class InviteCodeApiTest {

	@Container
	@ServiceConnection
	static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JwtTokenProvider jwtTokenProvider;

	@Autowired
	private InviteCodeService inviteCodeService;

	@Autowired
	private InviteCodeRepository inviteCodeRepository;

	@Autowired
	private UserRepository userRepository;

	private User owner;

	@BeforeEach
	void setUp() {
		owner = saveUser("엄마", "mom@example.com", Role.OWNER);
	}

	@AfterEach
	void tearDown() {
		// 초대코드가 사용자를 참조하므로 먼저 지운다
		inviteCodeRepository.deleteAllInBatch();
		userRepository.deleteAllInBatch();
	}

	@Test
	void 가족장은_자기가_발급한_초대코드를_다시_볼_수_있다() throws Exception {
		InviteCode issued = inviteCodeService.issue(owner, 3);

		getInviteCode(owner)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.success").value(true))
				.andExpect(jsonPath("$.data.id").value(issued.getId()))
				.andExpect(jsonPath("$.data.code").value(issued.getCode()))
				.andExpect(jsonPath("$.data.maxUses").value(3))
				.andExpect(jsonPath("$.data.usedCount").value(0));
	}

	@Test
	void 여러_개면_가장_최근에_발급한_코드를_돌려준다() throws Exception {
		inviteCodeService.issue(owner, 1);
		InviteCode latest = inviteCodeService.issue(owner, 2);

		getInviteCode(owner)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.code").value(latest.getCode()));
	}

	@Test
	void 삭제된_코드만_있으면_404() throws Exception {
		InviteCode issued = inviteCodeService.issue(owner, 3);
		issued.markDeleted(LocalDateTime.now());
		inviteCodeRepository.save(issued);

		getInviteCode(owner)
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.error.code").value("INVITE_CODE_NOT_FOUND"));
	}

	@Test
	void 구성원은_403() throws Exception {
		inviteCodeService.issue(owner, 3);
		User member = saveUser("아빠", "dad@example.com", Role.MEMBER);

		getInviteCode(member)
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.error.code").value("FORBIDDEN"));
	}

	@Test
	void 토큰이_없으면_401() throws Exception {
		mockMvc.perform(get("/api/invite-code"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.error.code").value("UNAUTHORIZED"));
	}

	@Test
	void 한_번에_10명까지_늘릴_수_있다() throws Exception {
		InviteCode issued = inviteCodeService.issue(owner, 1);

		increaseMaxUses(owner, issued.getId(), "10")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.maxUses").value(11));
	}

	@Test
	void 한_번에_10명을_넘게_늘리면_400이고_한도는_그대로다() throws Exception {
		InviteCode issued = inviteCodeService.issue(owner, 1);

		for (String slots : new String[] {"11", String.valueOf(Integer.MAX_VALUE)}) {
			increaseMaxUses(owner, issued.getId(), slots)
					.andExpect(status().isBadRequest())
					.andExpect(jsonPath("$.error.code").value("INVALID_INPUT"));
		}
		assertThat(inviteCodeRepository.findById(issued.getId()).orElseThrow().getMaxUses()).isEqualTo(1);
	}

	private ResultActions increaseMaxUses(User user, Long id, String additionalSlots) throws Exception {
		return mockMvc.perform(patch("/api/invite-code/{id}/increase-max-uses", id)
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + jwtTokenProvider.createAccessToken(user))
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"additionalSlots\":" + additionalSlots + "}"));
	}

	private ResultActions getInviteCode(User user) throws Exception {
		return mockMvc.perform(get("/api/invite-code")
				.header(HttpHeaders.AUTHORIZATION, "Bearer " + jwtTokenProvider.createAccessToken(user)));
	}

	private User saveUser(String name, String email, Role role) {
		return userRepository.save(User.builder().name(name).email(email).password("encoded").role(role).build());
	}
}
