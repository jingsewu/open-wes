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
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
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
        when(redisUtils.setContains(RedisConstants.USER_SESSION_TOKENS_CACHE + "alice", token)).thenReturn(true);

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
        when(redisUtils.setContains(RedisConstants.USER_SESSION_TOKENS_CACHE + "alice", token)).thenReturn(false);

        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/user/1");
        request.addHeader("Authorization", "Bearer " + token);
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();

        new JwtAuthenticationFilter(jwtUtils, redisUtils).doFilter(request, response, chain);

        assertNull(SecurityContextHolder.getContext().getAuthentication());
        assertNotNull(chain.getRequest());
    }

    @Test
    void blocksBusinessEndpointsUntilTemporaryPasswordIsChanged() throws Exception {
        String token = jwtUtils.generateToken(List.of("*:*"), "alice", Set.of("WH01"), "test");
        RedisUtils redisUtils = mock(RedisUtils.class);
        when(redisUtils.setContains(RedisConstants.USER_SESSION_TOKENS_CACHE + "alice", token)).thenReturn(true);
        when(redisUtils.get(RedisConstants.USER_MUST_CHANGE_PASSWORD_CACHE + "alice")).thenReturn("1");

        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/user/1");
        request.addHeader("Authorization", "Bearer " + token);
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        new JwtAuthenticationFilter(jwtUtils, redisUtils).doFilter(request, response, chain);

        assertEquals(403, response.getStatus());
        assertEquals("true", response.getHeader("X-Must-Change-Password"));
        assertNull(SecurityContextHolder.getContext().getAuthentication());
        verify(chain, never()).doFilter(any(), any());
    }

    @Test
    void allowsPasswordChangeAndSignoutWhileTemporaryPasswordIsActive() throws Exception {
        String token = jwtUtils.generateToken(List.of("*:*"), "alice", Set.of("WH01"), "test");
        RedisUtils redisUtils = mock(RedisUtils.class);
        when(redisUtils.setContains(RedisConstants.USER_SESSION_TOKENS_CACHE + "alice", token)).thenReturn(true);
        when(redisUtils.get(RedisConstants.USER_MUST_CHANGE_PASSWORD_CACHE + "alice")).thenReturn("1");

        MockHttpServletRequest changePassword = new MockHttpServletRequest("POST", "/api/currentUser/password");
        changePassword.addHeader("Authorization", "Bearer " + token);
        new JwtAuthenticationFilter(jwtUtils, redisUtils)
                .doFilter(changePassword, new MockHttpServletResponse(), new MockFilterChain());
        assertNotNull(SecurityContextHolder.getContext().getAuthentication());

        SecurityContextHolder.clearContext();
        MockHttpServletRequest signout = new MockHttpServletRequest("GET", "/api/auth/signout");
        signout.addHeader("Authorization", "Bearer " + token);
        new JwtAuthenticationFilter(jwtUtils, redisUtils)
                .doFilter(signout, new MockHttpServletResponse(), new MockFilterChain());
        assertNotNull(SecurityContextHolder.getContext().getAuthentication());
    }

    @Test
    void acceptsMultipleActiveSessionsForSameUser() throws Exception {
        String tokenA = jwtUtils.generateToken(List.of("*:*"), "alice", Set.of("WH01"), "test");
        String tokenB = jwtUtils.generateToken(List.of("*:*"), "alice", Set.of("WH02"), "test");
        RedisUtils redisUtils = mock(RedisUtils.class);
        when(redisUtils.setContains(RedisConstants.USER_SESSION_TOKENS_CACHE + "alice", tokenA)).thenReturn(true);
        when(redisUtils.setContains(RedisConstants.USER_SESSION_TOKENS_CACHE + "alice", tokenB)).thenReturn(true);

        MockHttpServletRequest first = new MockHttpServletRequest("GET", "/api/user/1");
        first.addHeader("Authorization", "Bearer " + tokenA);
        new JwtAuthenticationFilter(jwtUtils, redisUtils).doFilter(first, new MockHttpServletResponse(), new MockFilterChain());
        assertEquals("alice", SecurityContextHolder.getContext().getAuthentication().getPrincipal());

        SecurityContextHolder.clearContext();
        MockHttpServletRequest second = new MockHttpServletRequest("GET", "/api/user/1");
        second.addHeader("Authorization", "Bearer " + tokenB);
        new JwtAuthenticationFilter(jwtUtils, redisUtils).doFilter(second, new MockHttpServletResponse(), new MockFilterChain());
        assertEquals("alice", SecurityContextHolder.getContext().getAuthentication().getPrincipal());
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
