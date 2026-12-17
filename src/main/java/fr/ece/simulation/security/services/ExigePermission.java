package fr.ece.simulation.security.services;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Permission exigée par un endpoint, vérifiée avant l'appel. Un endpoint {@code /api/**} sans cette
 * annotation (ni {@link Public}) est refusé : fail closed.
 */
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface ExigePermission {
  Permission value();
}
