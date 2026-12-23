package org.openwes.user.config.security;

import org.junit.jupiter.api.Test;

import java.util.HashSet;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class TempPasswordGeneratorTest {

    @Test
    void generatesTwelveCharAlphanumericPasswords() {
        Set<String> generated = new HashSet<>();
        for (int i = 0; i < 100; i++) {
            String password = TempPasswordGenerator.generate();
            assertEquals(12, password.length());
            assertTrue(password.matches("[A-Za-z2-9]+"), password);
            generated.add(password);
        }
        assertTrue(generated.size() > 95, "generated passwords should be random");
    }
}
