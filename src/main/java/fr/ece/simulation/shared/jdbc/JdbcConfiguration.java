package fr.ece.simulation.shared.jdbc;

import java.sql.SQLException;
import java.util.List;
import org.postgresql.util.PGobject;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.convert.converter.Converter;
import org.springframework.data.convert.ReadingConverter;
import org.springframework.data.convert.WritingConverter;
import org.springframework.data.jdbc.repository.config.AbstractJdbcConfiguration;

/** Configuration Spring Data JDBC : conversion entre {@link Json} et les colonnes JSONB. */
@Configuration(proxyBeanMethods = false)
public class JdbcConfiguration extends AbstractJdbcConfiguration {

  @Override
  protected List<?> userConverters() {
    return List.of(new JsonVersPGobject(), new PGobjectVersJson());
  }

  @WritingConverter
  static final class JsonVersPGobject implements Converter<Json, PGobject> {

    @Override
    public PGobject convert(Json source) {
      try {
        PGobject objet = new PGobject();
        objet.setType("jsonb");
        objet.setValue(source.valeur());
        return objet;
      } catch (SQLException e) {
        throw new IllegalStateException("Conversion JSONB impossible", e);
      }
    }
  }

  @ReadingConverter
  static final class PGobjectVersJson implements Converter<PGobject, Json> {

    @Override
    public Json convert(PGobject source) {
      return source.getValue() == null ? null : Json.of(source.getValue());
    }
  }
}
