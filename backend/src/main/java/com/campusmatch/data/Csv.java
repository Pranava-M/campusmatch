package com.campusmatch.data;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.Reader;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Minimal CSV reader: header row, commas, double-quoted fields with "" escapes. */
public final class Csv {
    private Csv() { }

    /** One data row, keyed by header name, plus its line number for error messages. */
    public record Row(int line, Map<String, String> values) {
        public String get(String column) {
            String v = values.get(column);
            if (v == null || v.isBlank()) throw new IllegalArgumentException("line " + line + ": " + column + " is empty");
            return v.trim();
        }

        public String getOrNull(String column) {
            String v = values.get(column);
            return v == null || v.isBlank() ? null : v.trim();
        }

        public int getInt(String column) {
            try {
                return Integer.parseInt(get(column));
            } catch (NumberFormatException e) {
                throw new IllegalArgumentException("line " + line + ": " + column + " must be a whole number");
            }
        }

        public double getDouble(String column) {
            try {
                return Double.parseDouble(get(column));
            } catch (NumberFormatException e) {
                throw new IllegalArgumentException("line " + line + ": " + column + " must be a number");
            }
        }
    }

    public static List<Row> read(Reader reader) throws IOException {
        BufferedReader in = new BufferedReader(reader);
        String headerLine = in.readLine();
        if (headerLine == null) return List.of();
        List<String> header = split(headerLine.replace("﻿", ""));
        List<Row> rows = new ArrayList<>();
        String line;
        int number = 1;
        while ((line = in.readLine()) != null) {
            number++;
            if (line.isBlank()) continue;
            List<String> cells = split(line);
            Map<String, String> values = new LinkedHashMap<>();
            for (int i = 0; i < header.size(); i++) {
                values.put(header.get(i).trim(), i < cells.size() ? cells.get(i) : "");
            }
            rows.add(new Row(number, values));
        }
        return rows;
    }

    static List<String> split(String line) {
        List<String> cells = new ArrayList<>();
        StringBuilder cell = new StringBuilder();
        boolean quoted = false;
        for (int i = 0; i < line.length(); i++) {
            char ch = line.charAt(i);
            if (quoted) {
                if (ch == '"' && i + 1 < line.length() && line.charAt(i + 1) == '"') {
                    cell.append('"');
                    i++;
                } else if (ch == '"') {
                    quoted = false;
                } else {
                    cell.append(ch);
                }
            } else if (ch == '"') {
                quoted = true;
            } else if (ch == ',') {
                cells.add(cell.toString());
                cell.setLength(0);
            } else {
                cell.append(ch);
            }
        }
        cells.add(cell.toString());
        return cells;
    }

    /** Quotes a value for CSV output when needed. */
    public static String escape(Object value) {
        if (value == null) return "";
        String s = value.toString();
        if (s.contains(",") || s.contains("\"") || s.contains("\n")) {
            return '"' + s.replace("\"", "\"\"") + '"';
        }
        return s;
    }
}
