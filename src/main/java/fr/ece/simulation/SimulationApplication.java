package fr.ece.simulation;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/** Point d'entrée du service de simulation ASPEN. */
@SpringBootApplication
public class SimulationApplication {

  public static void main(String[] args) {
    SpringApplication.run(SimulationApplication.class, args);
  }
}
