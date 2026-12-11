package db.migration;

import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;

/**
 * On H2 databases first created by Hibernate, branch columns are an ENUM type listing only the branches
 * that existed then, so newer branches such as CHEM are rejected. This turns them into plain VARCHAR(10),
 * as V1 defines them. On databases created by V1, or on PostgreSQL, there is nothing to change.
 */
public class V3__Branch_columns_to_varchar extends BaseJavaMigration {

    @Override
    public void migrate(Context context) throws Exception {
        Connection c = context.getConnection();
        if (!c.getMetaData().getDatabaseProductName().toLowerCase().contains("h2")) return;
        List<String[]> found = new ArrayList<>();
        String sql = """
                select table_name, column_name from information_schema.columns
                where upper(column_name) = 'BRANCH' and upper(data_type) = 'ENUM'
                """;
        try (Statement s = c.createStatement(); ResultSet rs = s.executeQuery(sql)) {
            while (rs.next()) found.add(new String[] {rs.getString(1), rs.getString(2)});
        }
        for (String[] t : found) {
            try (Statement s = c.createStatement()) {
                s.execute("alter table \"" + t[0] + "\" alter column \"" + t[1] + "\" set data type varchar(10)");
            }
        }
    }
}
