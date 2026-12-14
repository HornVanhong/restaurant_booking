package com.restaurantbooking.api.menu;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.restaurantbooking.api.audit.AuditAction;
import com.restaurantbooking.api.audit.AuditLog;
import com.restaurantbooking.api.common.error.ApiException;
import com.restaurantbooking.api.common.error.ApiException.FieldError;
import com.restaurantbooking.api.common.error.ErrorCode;
import com.restaurantbooking.api.common.web.Actor;
import com.restaurantbooking.api.restaurant.application.PublicRestaurantQuery;
import com.restaurantbooking.api.restaurant.application.RestaurantAccess;
import com.restaurantbooking.api.restaurant.domain.Restaurant;

/** Menu sections and items (FR-018, NFR-010, SPEC-002 §2.7). Display only: no ordering, no payment. */
@Service
public class MenuService {

	public static final int MAX_SECTIONS = 30;
	public static final int MAX_ITEMS = 300;

	private final RestaurantAccess access;
	private final MenuSectionRepository sections;
	private final MenuItemRepository items;
	private final PublicRestaurantQuery publicRestaurants;
	private final AuditLog audit;

	MenuService(RestaurantAccess access, MenuSectionRepository sections, MenuItemRepository items,
			PublicRestaurantQuery publicRestaurants, AuditLog audit) {
		this.access = access;
		this.sections = sections;
		this.items = items;
		this.publicRestaurants = publicRestaurants;
		this.audit = audit;
	}

	// --- inputs: absent = unchanged, JSON null = cleared (description) ---

	/** Setters run only for present properties, so {@code null} accessors mean "absent" (see BUG-002). */
	public static final class SectionInput {

		private Optional<String> name;
		private Optional<String> description;
		private Optional<Boolean> visible;

		public void setName(String value) {
			name = Optional.ofNullable(value);
		}

		public void setDescription(String value) {
			description = Optional.ofNullable(value);
		}

		public void setVisible(Boolean value) {
			visible = Optional.ofNullable(value);
		}

		public Optional<String> name() {
			return name;
		}

		public Optional<String> description() {
			return description;
		}

		public Optional<Boolean> visible() {
			return visible;
		}
	}

	/** {@code amount} is read as a raw JSON value so a JSON number can be told apart from a string (NFR-010). */
	public record PriceInput(Object amount, String currency) {
	}

	public static final class ItemInput {

		private Optional<String> name;
		private Optional<String> description;
		private Optional<PriceInput> price;
		private Optional<Boolean> visible;
		private Optional<UUID> sectionId;

		public void setName(String value) {
			name = Optional.ofNullable(value);
		}

		public void setDescription(String value) {
			description = Optional.ofNullable(value);
		}

		public void setPrice(PriceInput value) {
			price = Optional.ofNullable(value);
		}

		public void setVisible(Boolean value) {
			visible = Optional.ofNullable(value);
		}

		public void setSectionId(UUID value) {
			sectionId = Optional.ofNullable(value);
		}

		public Optional<String> name() {
			return name;
		}

		public Optional<String> description() {
			return description;
		}

		public Optional<PriceInput> price() {
			return price;
		}

		public Optional<Boolean> visible() {
			return visible;
		}

		public Optional<UUID> sectionId() {
			return sectionId;
		}
	}

	// --- views ---

	public record ItemView(UUID id, UUID sectionId, String name, String description, Money.View price, int position,
			boolean visible) {

		static ItemView of(MenuItem i) {
			return new ItemView(i.getId(), i.getSectionId(), i.getName(), i.getDescription(), Money.View.of(i.getPrice()),
					i.getPosition(), i.isVisible());
		}
	}

	public record SectionView(UUID id, String name, String description, int position, boolean visible,
			List<ItemView> items) {
	}

	public record OwnerMenu(List<SectionView> sections) {
	}

	public record PublicItem(UUID id, String name, String description, Money.View price) {
	}

	public record PublicSection(UUID id, String name, String description, List<PublicItem> items) {
	}

	public record PublicMenu(List<PublicSection> sections) {
	}

	// --- owner ---

	@Transactional(readOnly = true)
	public OwnerMenu ownerMenu(Actor actor, UUID restaurantId) {
		access.requireOwned(restaurantId, actor);
		return menu(restaurantId);
	}

	/** The whole menu, hidden entries included, for an administrator's review. */
	@Transactional(readOnly = true)
	public OwnerMenu forReview(UUID restaurantId) {
		return menu(restaurantId);
	}

	@Transactional
	public SectionView createSection(Actor actor, UUID restaurantId, SectionInput in) {
		access.requireOwnedForUpdate(restaurantId, actor);
		if (sections.countByRestaurantId(restaurantId) >= MAX_SECTIONS) {
			throw limit("sections", MAX_SECTIONS);
		}
		MenuSection section = new MenuSection(restaurantId, sections.maxPosition(restaurantId) + 1);
		applySection(section, in, true);
		sections.saveAndFlush(section);
		audit.record(actor, AuditAction.MENU_SECTION_CREATED, "MENU_SECTION", section.getId(), restaurantId, Map.of());
		return sectionView(section, List.of());
	}

	@Transactional
	public SectionView updateSection(Actor actor, UUID restaurantId, UUID sectionId, SectionInput in) {
		access.requireOwned(restaurantId, actor);
		MenuSection section = section(restaurantId, sectionId);
		applySection(section, in, false);
		audit.record(actor, AuditAction.MENU_SECTION_UPDATED, "MENU_SECTION", sectionId, restaurantId,
				Map.of("fields", fields(in.name(), "name", in.description(), "description", in.visible(), "visible")));
		return sectionView(section, items.findBySection(sectionId));
	}

	@Transactional
	public void deleteSection(Actor actor, UUID restaurantId, UUID sectionId) {
		access.requireOwnedForUpdate(restaurantId, actor);
		MenuSection section = section(restaurantId, sectionId);
		items.deleteBySection(sectionId);
		sections.deleteById(section.getId());
		sections.flush();
		audit.record(actor, AuditAction.MENU_SECTION_DELETED, "MENU_SECTION", sectionId, restaurantId, Map.of());
	}

	@Transactional
	public OwnerMenu reorderSections(Actor actor, UUID restaurantId, List<UUID> ids) {
		access.requireOwnedForUpdate(restaurantId, actor);
		List<MenuSection> current = sections.findOrdered(restaurantId);
		requirePermutation(ids, current.stream().map(MenuSection::getId).toList());
		Map<UUID, MenuSection> byId = new HashMap<>();
		current.forEach(s -> byId.put(s.getId(), s));
		for (int i = 0; i < ids.size(); i++) {
			byId.get(ids.get(i)).setPosition(i);
		}
		sections.flush();
		audit.record(actor, AuditAction.MENU_REORDERED, "MENU", restaurantId, restaurantId, Map.of("level", "sections"));
		return menu(restaurantId);
	}

	@Transactional
	public ItemView createItem(Actor actor, UUID restaurantId, UUID sectionId, ItemInput in) {
		access.requireOwnedForUpdate(restaurantId, actor);
		section(restaurantId, sectionId);
		if (items.countByRestaurantId(restaurantId) >= MAX_ITEMS) {
			throw limit("items", MAX_ITEMS);
		}
		if (in.sectionId() != null) {
			throw ApiException.validation(List.of(new FieldError("sectionId", "is not allowed when creating an item")));
		}
		MenuItem item = new MenuItem(restaurantId, sectionId, items.maxPosition(sectionId) + 1);
		applyItem(item, in, true, restaurantId);
		items.saveAndFlush(item);
		audit.record(actor, AuditAction.MENU_ITEM_CREATED, "MENU_ITEM", item.getId(), restaurantId, Map.of());
		return ItemView.of(item);
	}

	@Transactional
	public ItemView updateItem(Actor actor, UUID restaurantId, UUID itemId, ItemInput in) {
		access.requireOwnedForUpdate(restaurantId, actor);
		MenuItem item = items.findByIdAndRestaurantId(itemId, restaurantId).orElseThrow(ApiException::notFound);
		applyItem(item, in, false, restaurantId);
		items.flush();
		audit.record(actor, AuditAction.MENU_ITEM_UPDATED, "MENU_ITEM", itemId, restaurantId, Map.of("fields",
				fields(in.name(), "name", in.description(), "description", in.price(), "price", in.visible(), "visible",
						in.sectionId(), "sectionId")));
		return ItemView.of(item);
	}

	@Transactional
	public void deleteItem(Actor actor, UUID restaurantId, UUID itemId) {
		access.requireOwned(restaurantId, actor);
		MenuItem item = items.findByIdAndRestaurantId(itemId, restaurantId).orElseThrow(ApiException::notFound);
		items.delete(item);
		items.flush();
		audit.record(actor, AuditAction.MENU_ITEM_DELETED, "MENU_ITEM", itemId, restaurantId, Map.of());
	}

	@Transactional
	public SectionView reorderItems(Actor actor, UUID restaurantId, UUID sectionId, List<UUID> ids) {
		access.requireOwnedForUpdate(restaurantId, actor);
		MenuSection section = section(restaurantId, sectionId);
		List<MenuItem> current = items.findBySection(sectionId);
		requirePermutation(ids, current.stream().map(MenuItem::getId).toList());
		Map<UUID, MenuItem> byId = new HashMap<>();
		current.forEach(i -> byId.put(i.getId(), i));
		for (int i = 0; i < ids.size(); i++) {
			byId.get(ids.get(i)).setPosition(i);
		}
		items.flush();
		audit.record(actor, AuditAction.MENU_REORDERED, "MENU_SECTION", sectionId, restaurantId, Map.of("level", "items"));
		return sectionView(section, items.findBySection(sectionId));
	}

	// --- public ---

	/** Visible sections with their visible items; the restaurant must be public (FR-005, FR-018). */
	@Transactional(readOnly = true)
	public PublicMenu publicMenu(String slug) {
		Restaurant restaurant = publicRestaurants.findPublic(slug);
		Map<UUID, List<MenuItem>> bySection = groupBySection(items.findByRestaurant(restaurant.getId()));
		List<PublicSection> result = sections.findOrdered(restaurant.getId()).stream()
				.filter(MenuSection::isVisible)
				.map(s -> new PublicSection(s.getId(), s.getName(), s.getDescription(),
						bySection.getOrDefault(s.getId(), List.of()).stream().filter(MenuItem::isVisible)
								.map(i -> new PublicItem(i.getId(), i.getName(), i.getDescription(), Money.View.of(i.getPrice())))
								.toList()))
				.toList();
		return new PublicMenu(result);
	}

	// --- helpers ---

	private OwnerMenu menu(UUID restaurantId) {
		Map<UUID, List<MenuItem>> bySection = groupBySection(items.findByRestaurant(restaurantId));
		return new OwnerMenu(sections.findOrdered(restaurantId).stream()
				.map(s -> sectionView(s, bySection.getOrDefault(s.getId(), List.of()))).toList());
	}

	private static Map<UUID, List<MenuItem>> groupBySection(List<MenuItem> all) {
		Map<UUID, List<MenuItem>> result = new HashMap<>();
		all.forEach(i -> result.computeIfAbsent(i.getSectionId(), k -> new ArrayList<>()).add(i));
		return result;
	}

	private static SectionView sectionView(MenuSection s, List<MenuItem> sectionItems) {
		return new SectionView(s.getId(), s.getName(), s.getDescription(), s.getPosition(), s.isVisible(),
				sectionItems.stream().map(ItemView::of).toList());
	}

	private MenuSection section(UUID restaurantId, UUID sectionId) {
		return sections.findByIdAndRestaurantId(sectionId, restaurantId).orElseThrow(ApiException::notFound);
	}

	private static void applySection(MenuSection section, SectionInput in, boolean creating) {
		List<FieldError> errors = new ArrayList<>();
		String name = text(in.name(), "name", 1, 80, creating, errors);
		String description = text(in.description(), "description", 0, 300, false, errors);
		if (in.visible() != null && in.visible().isEmpty()) {
			errors.add(new FieldError("visible", "must be true or false"));
		}
		if (!errors.isEmpty()) {
			throw ApiException.validation(errors);
		}
		if (in.name() != null || creating) {
			section.setName(name);
		}
		if (in.description() != null) {
			section.setDescription(description);
		}
		if (in.visible() != null) {
			section.setVisible(in.visible().get());
		}
	}

	private void applyItem(MenuItem item, ItemInput in, boolean creating, UUID restaurantId) {
		List<FieldError> errors = new ArrayList<>();
		String name = text(in.name(), "name", 1, 120, creating, errors);
		String description = text(in.description(), "description", 0, 500, false, errors);
		Money price = null;
		if (in.price() != null || creating) {
			PriceInput p = in.price() == null ? null : in.price().orElse(null);
			Optional<BigDecimal> amount = p == null ? Optional.empty() : Money.parseAmount(p.amount());
			if (amount.isEmpty()) {
				errors.add(new FieldError("price.amount",
						"must be a string with up to 8 digits and 2 decimals, for example \"12.50\""));
			}
			if (p == null || !Money.isSupportedCurrency(p.currency())) {
				errors.add(new FieldError("price.currency", "must be USD"));
			}
			if (amount.isPresent() && p != null && Money.isSupportedCurrency(p.currency())) {
				price = new Money(amount.get(), p.currency());
			}
		}
		if (in.visible() != null && in.visible().isEmpty()) {
			errors.add(new FieldError("visible", "must be true or false"));
		}
		MenuSection target = null;
		if (in.sectionId() != null) {
			target = in.sectionId().flatMap(id -> sections.findByIdAndRestaurantId(id, restaurantId)).orElse(null);
			if (target == null) {
				errors.add(new FieldError("sectionId", "must be a section of this restaurant"));
			}
		}
		if (!errors.isEmpty()) {
			throw ApiException.validation(errors);
		}
		if (in.name() != null || creating) {
			item.setName(name);
		}
		if (in.description() != null) {
			item.setDescription(description);
		}
		if (price != null) {
			item.setPrice(price);
		}
		if (in.visible() != null) {
			item.setVisible(in.visible().get());
		}
		if (target != null && !target.getId().equals(item.getSectionId())) {
			item.moveTo(target.getId(), items.maxPosition(target.getId()) + 1);
		}
	}

	private static String text(Optional<String> value, String field, int min, int max, boolean required,
			List<FieldError> errors) {
		if (value == null && !required) {
			return null;
		}
		String text = value == null ? null : value.map(String::strip).filter(s -> !s.isEmpty()).orElse(null);
		if (text == null) {
			if (min > 0) {
				errors.add(new FieldError(field, "must be " + min + " to " + max + " characters"));
			}
			return null;
		}
		if (text.codePointCount(0, text.length()) > max) {
			errors.add(new FieldError(field, "must be " + (min > 0 ? min + " to " : "at most ") + max + " characters"));
		}
		return text;
	}

	private static List<String> fields(Object... pairs) {
		List<String> names = new ArrayList<>();
		for (int i = 0; i < pairs.length; i += 2) {
			if (pairs[i] != null) {
				names.add((String) pairs[i + 1]);
			}
		}
		return names;
	}

	static void requirePermutation(List<UUID> ids, List<UUID> current) {
		if (ids == null || ids.size() != current.size() || new HashSet<>(ids).size() != ids.size()
				|| !new HashSet<>(current).equals(new HashSet<>(ids))) {
			throw ApiException.validation(List.of(new FieldError("ids", "must list every current id exactly once")));
		}
	}

	private static ApiException limit(String what, int max) {
		return new ApiException(ErrorCode.MENU_LIMIT_REACHED, "A restaurant menu can have at most " + max + " " + what + ".");
	}
}
