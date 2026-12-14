package com.restaurantbooking.api.media;

import java.nio.file.Path;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** {@code app.media.dir}: where {@link LocalDiskImageStorage} keeps uploaded images. */
@ConfigurationProperties("app.media")
public record MediaProperties(@DefaultValue("./var/media") Path dir) {
}
