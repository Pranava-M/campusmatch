package db.migration;

import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;

/**
 * Databases first created by Hibernate (before Flyway) carry CHECK constraints that list the branches
 * that existed then, so newer branches such as CHEM cannot be stored. This drops every check constraint
 * that lists the branch values. Their generated names differ per database, so they are looked up.
 * On databases created by V1 there are none, and this does nothing.
 */
public class V2__Drop_branch_enum_checks extends BaseJavaMigration {

    @Override
    public void migrate(Context context) throws Exception {
        Connection c = context.getConnection();
        List<String[]> found = new ArrayList<>();
        String sql = """
                select tc.table_name, tc.constraint_name
                from information_schema.table_constraints tc
                join information_schema.check_constraints cc
                  on cc.constraint_name = tc.constraint_name and cc.constraint_schema = tc.constraint_schema
                where tc.constraint_type = 'CHECK' and cc.check_clause like '%ALL_UG%'
                """;
        try (Statement s = c.createStatement(); ResultSet rs = s.executeQuery(sql)) {
            while (rs.next()) found.add(new String[] {rs.getString(1), rs.getString(2)});
        }
        for (String[] t : found) {
            try (Statement s = c.createStatement()) {
                s.execute("alter table \"" + t[0] + "\" drop constraint \"" + t[1] + "\"");
            }
        }
    }
}
