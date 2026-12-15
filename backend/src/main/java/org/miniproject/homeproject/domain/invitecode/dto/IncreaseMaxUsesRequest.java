package org.miniproject.homeproject.domain.invitecode.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record IncreaseMaxUsesRequest(
		// 상한이 없으면 큰 값이 maxUses(int)를 넘쳐 음수로 만들고, 그 뒤로 아무도 가입할 수 없게 된다
		@NotNull @Min(1) @Max(MAX_ADDITIONAL_SLOTS) Integer additionalSlots
) {
	public static final int MAX_ADDITIONAL_SLOTS = 10;
}
