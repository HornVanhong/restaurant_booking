package com.restaurantbooking.api.identity.domain;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

@Entity
@Table(name = "users")
public class User {

	@Id
	private UUID id;

	@Column(nullable = false, unique = true, length = 254)
	private String email;

	@Column(name = "password_hash", nullable = false, length = 100)
	private String passwordHash;

	@Column(name = "display_name", nullable = false, length = 100)
	private String displayName;

	@Column(length = 20)
	private String phone;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private Role role;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private AccountStatus status;

	@Column(name = "preferred_locale", nullable = false, length = 5)
	private String preferredLocale;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	@Version
	private long version;

	protected User() {
	}

	public User(String normalizedEmail, String passwordHash, String displayName, String phone, Role role, Instant now) {
		this.id = UUID.randomUUID();
		this.email = normalizedEmail;
		this.passwordHash = passwordHash;
		this.displayName = displayName;
		this.phone = phone;
		this.role = role;
		this.status = AccountStatus.ACTIVE;
		this.preferredLocale = "en";
		this.createdAt = now;
		this.updatedAt = now;
	}

	public boolean isActive() {
		return status == AccountStatus.ACTIVE;
	}

	public void updateProfile(String displayName, String phone, String preferredLocale, Instant now) {
		this.displayName = displayName;
		this.phone = phone;
		this.preferredLocale = preferredLocale;
		this.updatedAt = now;
	}

	public void suspend(Instant now) {
		this.status = AccountStatus.SUSPENDED;
		this.updatedAt = now;
	}

	public void reactivate(Instant now) {
		this.status = AccountStatus.ACTIVE;
		this.updatedAt = now;
	}

	/** Removes what identifies the person (FR-030). The row stays because reservations and audit events use it. */
	public void anonymise(String unusablePasswordHash, Instant now) {
		this.email = "deleted-" + id + "@deleted.invalid";
		this.displayName = "Deleted user";
		this.phone = null;
		this.passwordHash = unusablePasswordHash;
		this.status = AccountStatus.DELETED;
		this.updatedAt = now;
	}

	public void changePassword(String passwordHash, Instant now) {
		this.passwordHash = passwordHash;
		this.updatedAt = now;
	}

	public UUID getId() {
		return id;
	}

	public String getEmail() {
		return email;
	}

	public String getPasswordHash() {
		return passwordHash;
	}

	public String getDisplayName() {
		return displayName;
	}

	public String getPhone() {
		return phone;
	}

	public Role getRole() {
		return role;
	}

	public AccountStatus getStatus() {
		return status;
	}

	public String getPreferredLocale() {
		return preferredLocale;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}
}
