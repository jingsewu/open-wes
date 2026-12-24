package org.openwes.user.config.security;

import com.auth0.jwt.exceptions.JWTVerificationException;
import com.auth0.jwt.interfaces.DecodedJWT;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.commons.lang3.StringUtils;
import org.openwes.common.utils.constants.RedisConstants;
import org.openwes.common.utils.user.AuthConstants;
import org.openwes.common.utils.utils.RedisUtils;
import org.openwes.user.api.utils.JwtUtils;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Collections;
import java.util.Enumeration;
import java.util.List;
import java.util.stream.Collectors;

/**
 * Service-side JWT authentication for wes-server.
 *
 * <p>The gateway already authenticates every request, but wes-server must not rely on the network
 * boundary alone. This filter verifies the forwarded JWT itself, rejects tokens that are no longer
 * the active session in Redis, and replaces the {@code username} header with the verified claim so
 * a caller cannot spoof another user by sending the header directly.
 */
@RequiredArgsConstructor
@Slf4j
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final String BEARER_PREFIX = "Bearer ";
    private static final String MUST_CHANGE_PASSWORD_HEADER = "X-Must-Change-Password";
    private static final String CHANGE_PASSWORD_PATH = "/api/currentUser/password";
    private static final String SIGNOUT_PATH = "/api/auth/signout";

    private final JwtUtils jwtUtils;
    private final RedisUtils redisUtils;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String username = authenticate(request);
        if (username == null) {
            filterChain.doFilter(request, response);
            return;
        }
        if (mustChangePasswordRequired(username) && !isAllowedWhilePasswordChangeRequired(request)) {
            SecurityContextHolder.clearContext();
            rejectForPasswordChange(response);
            return;
        }
        filterChain.doFilter(new VerifiedUsernameRequestWrapper(request, username), response);
    }

    private boolean mustChangePasswordRequired(String username) {
        return redisUtils.get(RedisConstants.USER_MUST_CHANGE_PASSWORD_CACHE + username) != null;
    }

    private boolean isAllowedWhilePasswordChangeRequired(HttpServletRequest request) {
        String uri = request.getRequestURI();
        if (SIGNOUT_PATH.equals(uri)) {
            return true;
        }
        return "POST".equalsIgnoreCase(request.getMethod()) && CHANGE_PASSWORD_PATH.equals(uri);
    }

    private void rejectForPasswordChange(HttpServletResponse response) throws IOException {
        response.setStatus(HttpServletResponse.SC_FORBIDDEN);
        response.setHeader(MUST_CHANGE_PASSWORD_HEADER, "true");
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write("{\"msg\":\"Password change required\","
                + "\"description\":\"You must change your password before continuing\"}");
    }

    private String authenticate(HttpServletRequest request) {
        String token = resolveToken(request);
        if (StringUtils.isBlank(token)) {
            return null;
        }
        try {
            DecodedJWT jwt = jwtUtils.verifyJwt(token);
            String username = jwt.getClaim(AuthConstants.USERNAME).asString();
            if (StringUtils.isBlank(username)) {
                return null;
            }
            if (!redisUtils.setContains(RedisConstants.USER_SESSION_TOKENS_CACHE + username, token)) {
                log.debug("JWT rejected for user {}: token is not an active session", username);
                return null;
            }
            List<SimpleGrantedAuthority> authorities = extractAuthorities(jwt);
            UsernamePasswordAuthenticationToken authentication =
                    new UsernamePasswordAuthenticationToken(username, null, authorities);
            SecurityContextHolder.getContext().setAuthentication(authentication);
            return username;
        } catch (JWTVerificationException e) {
            log.debug("JWT verification failed: {}", e.getMessage());
            return null;
        }
    }

    private List<SimpleGrantedAuthority> extractAuthorities(DecodedJWT jwt) {
        List<String> authorities = jwt.getClaim(AuthConstants.AUTH_MENUS).asList(String.class);
        if (authorities == null) {
            return Collections.emptyList();
        }
        return authorities.stream().map(SimpleGrantedAuthority::new).collect(Collectors.toList());
    }

    private String resolveToken(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        if (StringUtils.isBlank(header)) {
            return null;
        }
        return header.startsWith(BEARER_PREFIX) ? header.substring(BEARER_PREFIX.length()).trim() : header.trim();
    }

    private static final class VerifiedUsernameRequestWrapper extends HttpServletRequestWrapper {

        private final String username;

        private VerifiedUsernameRequestWrapper(HttpServletRequest request, String username) {
            super(request);
            this.username = username;
        }

        @Override
        public String getHeader(String name) {
            if (AuthConstants.USERNAME.equalsIgnoreCase(name)) {
                return username;
            }
            return super.getHeader(name);
        }

        @Override
        public Enumeration<String> getHeaders(String name) {
            if (AuthConstants.USERNAME.equalsIgnoreCase(name)) {
                return Collections.enumeration(List.of(username));
            }
            return super.getHeaders(name);
        }
    }
}
