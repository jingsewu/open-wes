package org.openwes.ai.core.service.impl;

import org.junit.jupiter.api.Test;
import org.openwes.common.utils.utils.RedisUtils;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.startsWith;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class AiRateLimiterTest {

    @Test
    void allowsUntilLimitIsReached() {
        RedisUtils redisUtils = mock(RedisUtils.class);
        when(redisUtils.getAndIncrement(startsWith(AiRateLimiter.KEY_PREFIX + "chat:alice:"), eq(1)))
                .thenReturn(0L, 1L, 9L, 10L);
        AiRateLimiter limiter = new AiRateLimiter(redisUtils);

        assertTrue(limiter.tryAcquire("alice", "chat", 10));
        assertTrue(limiter.tryAcquire("alice", "chat", 10));
        assertTrue(limiter.tryAcquire("alice", "chat", 10));
        assertFalse(limiter.tryAcquire("alice", "chat", 10));
    }

    @Test
    void nonPositiveLimitDisablesThrottling() {
        RedisUtils redisUtils = mock(RedisUtils.class);
        AiRateLimiter limiter = new AiRateLimiter(redisUtils);

        assertTrue(limiter.tryAcquire("alice", "chat", 0));
        assertTrue(limiter.tryAcquire("alice", "chat", -1));
    }

    @Test
    void blankUserFallsBackToAnonymousBucket() {
        RedisUtils redisUtils = mock(RedisUtils.class);
        when(redisUtils.getAndIncrement(startsWith(AiRateLimiter.KEY_PREFIX + "analysis:anonymous:"), eq(1)))
                .thenReturn(0L);
        AiRateLimiter limiter = new AiRateLimiter(redisUtils);

        assertTrue(limiter.tryAcquire(null, "analysis", 10));
        assertTrue(limiter.tryAcquire("", "analysis", 10));
    }
}
