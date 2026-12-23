package org.openwes.user.config.security;

import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.openwes.common.utils.constants.RedisConstants;
import org.openwes.common.utils.utils.RedisUtils;
import org.openwes.user.api.utils.JwtUtils;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class JwtAuthenticationFilterTest {

    private static final String SECRET = "0123456789abcdef0123456789abcdef";

    private final JwtUtils jwtUtils = new JwtUtils(SECRET, 3600);

    @AfterEach
    void clearContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void authenticatesValidTokenAndOverridesSpoofedUsernameHeader() throws Exception {
        String token = jwtUtils.generateToken(List.of("*:*"), "alice", Set.of("WH01"), "test");
        RedisUtils redisUtils = mock(RedisUtils.class);
        when(redisUtils.get(RedisConstants.USER_TOKEN_CACHE + "alice")).thenReturn(token);

        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/user/1");
        request.addHeader("Authorization", "Bearer " + token);
        request.addHeader("username", "admin");
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();

        new JwtAuthenticationFilter(jwtUtils, redisUtils).doFilter(request, response, chain);

        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        assertNotNull(authentication);
        assertEquals("alice", authentication.getPrincipal());
        assertTrue(authentication.getAuthorities().stream()
                .anyMatch(authority -> "*:*".equals(authority.getAuthority())));
        jakarta.servlet.http.HttpServletRequest forwarded =
                (jakarta.servlet.http.HttpServletRequest) chain.getRequest();
        assertEquals("alice", forwarded.getHeader("username"));
        assertEquals(1, java.util.Collections.list(forwarded.getHeaders("username")).size());
    }

    @Test
    void rejectsTokenThatIsNoLongerTheActiveSession() throws Exception {
        String token = jwtUtils.generateToken(List.of("*:*"), "alice", Set.of("WH01"), "test");
        RedisUtils redisUtils = mock(RedisUtils.class);
        when(redisUtils.get(RedisConstants.USER_TOKEN_CACHE + "alice")).thenReturn("another-token");

        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/user/1");
        request.addHeader("Authorization", "Bearer " + token);
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();

        new JwtAuthenticationFilter(jwtUtils, redisUtils).doFilter(request, response, chain);

        assertNull(SecurityContextHolder.getContext().getAuthentication());
        assertNotNull(chain.getRequest());
    }

    @Test
    void doesNotAuthenticateWhenTokenIsMissingOrInvalid() throws Exception {
        RedisUtils redisUtils = mock(RedisUtils.class);

        MockHttpServletRequest noToken = new MockHttpServletRequest("GET", "/api/user/1");
        new JwtAuthenticationFilter(jwtUtils, redisUtils).doFilter(noToken, new MockHttpServletResponse(), new MockFilterChain());
        assertNull(SecurityContextHolder.getContext().getAuthentication());

        MockHttpServletRequest invalidToken = new MockHttpServletRequest("GET", "/api/user/1");
        invalidToken.addHeader("Authorization", "not-a-jwt");
        new JwtAuthenticationFilter(jwtUtils, redisUtils).doFilter(invalidToken, new MockHttpServletResponse(), new MockFilterChain());
        assertNull(SecurityContextHolder.getContext().getAuthentication());
    }
}
