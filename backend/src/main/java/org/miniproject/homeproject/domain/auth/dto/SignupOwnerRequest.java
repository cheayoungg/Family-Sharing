package org.miniproject.homeproject.domain.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record SignupOwnerRequest(
		@NotBlank @Size(max = 50) String name,
		@NotBlank @Email String email,
		@NotBlank @Size(min = 8, max = 64) String password,
		// 본인 포함 총 가족 인원. 상한이 없으면 초대코드 maxUses(int)가 int 최대값 근처가 되어, 이후 인원 늘리기에서 넘칠 수 있다
		@NotNull @Min(1) @Max(MAX_FAMILY_SIZE) Integer familySize
) {
	public static final int MAX_FAMILY_SIZE = 20;
}
