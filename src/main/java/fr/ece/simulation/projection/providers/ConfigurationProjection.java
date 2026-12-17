package fr.ece.simulation.projection.providers;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/** Active le projecteur Outbox périodique ({@code aspen.projection.intervalle}). */
@Configuration(proxyBeanMethods = false)
@EnableScheduling
class ConfigurationProjection {}
