package org.openwes.user.api.utils;

import com.auth0.jwt.interfaces.DecodedJWT;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class JwtUtilsTest {

    private static final String STRONG_SECRET = "0123456789abcdef0123456789abcdef";

    @Test
    void rejectsEmptyOrBlankSecret() {
        assertThrows(IllegalStateException.class, () -> new JwtUtils("", 3600));
        assertThrows(IllegalStateException.class, () -> new JwtUtils("   ", 3600));
        assertThrows(IllegalStateException.class, () -> new JwtUtils(null, 3600));
    }

    @Test
    void rejectsShortSecret() {
        assertThrows(IllegalStateException.class, () -> new JwtUtils("sanandxuan", 3600));
        assertThrows(IllegalStateException.class, () -> new JwtUtils("0123456789abcdef0123456789abcde", 3600));
    }

    @Test
    void acceptsStrongSecretAndSignsVerifiableTokens() {
        JwtUtils jwtUtils = new JwtUtils(STRONG_SECRET, 3600);

        String token = jwtUtils.generateToken(List.of("menus"), "admin", Set.of("WH01"), "test");
        DecodedJWT decoded = jwtUtils.verifyJwt(token);

        assertEquals("admin", decoded.getClaim("username").asString());
        assertEquals("test", decoded.getClaim("auth_tenant").asString());
    }
}
