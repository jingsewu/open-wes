package org.openwes.ai.core.service.impl;

import lombok.RequiredArgsConstructor;
import org.apache.commons.lang3.StringUtils;
import org.openwes.common.utils.utils.RedisUtils;
import org.springframework.stereotype.Component;

/**
 * Per-user, per-minute, per-endpoint rate limit for AI endpoints. A non-positive limit disables
 * throttling and is the operator's explicit escape hatch.
 */
@Component
@RequiredArgsConstructor
public class AiRateLimiter {

    static final String KEY_PREFIX = "ai:rate:";

    private final RedisUtils redisUtils;

    public boolean tryAcquire(String user, String bucket, int limitPerMinute) {
        if (limitPerMinute <= 0) {
            return true;
        }
        String principal = StringUtils.defaultIfBlank(user, "anonymous");
        long minuteBucket = System.currentTimeMillis() / 60_000L;
        long previous = redisUtils.getAndIncrement(KEY_PREFIX + bucket + ":" + principal + ":" + minuteBucket, 1);
        return previous < limitPerMinute;
    }
}
