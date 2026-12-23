package org.openwes.user.api.utils;

import com.auth0.jwt.JWT;
import com.auth0.jwt.JWTVerifier;
import com.auth0.jwt.algorithms.Algorithm;
import com.auth0.jwt.interfaces.DecodedJWT;
import com.google.common.collect.Lists;
import lombok.extern.slf4j.Slf4j;
import org.openwes.common.utils.user.AuthConstants;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.Date;
import java.util.List;
import java.util.Set;

import static org.openwes.common.utils.user.AuthConstants.*;

@Component
@Slf4j
public class JwtUtils {

    static final int MIN_SECRET_LENGTH = 32;

    private final String tokenSecret;
    private final int tokenExpiration;

    public JwtUtils(@Value("${Jwt.token.secret:${JWT_SECRET:}}") String tokenSecret,
                    @Value("${Jwt.token.expiration.seconds:3600}") int tokenExpiration) {
        String trimmedSecret = tokenSecret == null ? "" : tokenSecret.trim();
        if (trimmedSecret.length() < MIN_SECRET_LENGTH) {
            throw new IllegalStateException("JWT signing secret is not configured or too short. "
                    + "Set the JWT_SECRET environment variable (or Jwt.token.secret) to a random value of at least "
                    + MIN_SECRET_LENGTH + " characters, for example: openssl rand -hex 32");
        }
        this.tokenSecret = trimmedSecret;
        this.tokenExpiration = tokenExpiration;
    }

    public TokenResponse generateJwtCookie(List<String> authorities, String userName, Set<String> authWarehouseCodes, String tenantName) {
        String token = generateToken(authorities, userName, authWarehouseCodes, tenantName);
        return new TokenResponse().setToken(token).setExpiresIn(tokenExpiration);

    }

    public String generateToken(List<String> authorityList, String userName, Set<String> authWarehouseCodes, String tenantName) {
        Algorithm algorithm = Algorithm.HMAC256(tokenSecret);
        return JWT.create()
                .withClaim(AUTH_TENANT, tenantName)
                .withClaim(AuthConstants.USERNAME, userName)
                .withClaim(AUTH_MENUS, authorityList)
                .withClaim(AUTH_WAREHOUSE, Lists.newArrayList(authWarehouseCodes))
                .withExpiresAt(new Date(System.currentTimeMillis() + tokenExpiration * 1000L))
                .sign(algorithm);
    }

    public DecodedJWT verifyJwt(String token) {
        JWTVerifier verifier = JWT.require(Algorithm.HMAC256(tokenSecret)).build();
        return verifier.verify(token);
    }

}
