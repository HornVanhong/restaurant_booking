package com.restaurantbooking.api.notification;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.common.web.ApiDoc;
import com.restaurantbooking.api.notification.TelegramChatService.LinkCode;
import com.restaurantbooking.api.notification.TelegramChatService.TelegramView;

/** Telegram chats for a restaurant's booking alerts (FR-035; SPEC-011 §3). */
@RestController
@RequestMapping("/api/v1/owner/restaurants/{id}/telegram")
public class TelegramController {

	private final TelegramChatService chats;

	public TelegramController(TelegramChatService chats) {
		this.chats = chats;
	}

	@ApiDoc("Show whether Telegram alerts are on and which chats receive them")
	@GetMapping
	TelegramView view(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
		return chats.view(Actor.of(jwt), id);
	}

	@ApiDoc(value = "Create a one-time code, valid 15 minutes, to connect a Telegram chat", success = 201,
			errors = 409)
	@PostMapping("/link-codes")
	@ResponseStatus(HttpStatus.CREATED)
	LinkCode createCode(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
		return chats.createCode(Actor.of(jwt), id);
	}

	@ApiDoc("Stop sending alerts to a chat")
	@DeleteMapping("/chats/{chatId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void remove(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @PathVariable UUID chatId) {
		chats.remove(Actor.of(jwt), id, chatId);
	}
}
