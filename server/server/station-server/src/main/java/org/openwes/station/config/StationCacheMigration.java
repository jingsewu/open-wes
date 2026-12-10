package org.openwes.station.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.util.Set;

@Component
@RequiredArgsConstructor
@Slf4j
public class StationCacheMigration implements ApplicationRunner {

    /**
     * Bump this marker whenever the station cache schema changes again and the
     * stale entries must be dropped. Without the marker the migration would wipe
     * every station's cache on each restart, leaving paused stations unreachable.
     */
    private static final String MIGRATION_MARKER = "WorkStationCacheMigration:v2";

    private final StringRedisTemplate redisTemplate;

    @Override
    public void run(ApplicationArguments args) {
        if (Boolean.TRUE.equals(redisTemplate.hasKey(MIGRATION_MARKER))) {
            return;
        }

        Set<String> keys = redisTemplate.keys("WorkStation:*");
        if (keys != null && !keys.isEmpty()) {
            log.info("Clearing {} stale WorkStation cache entries for schema migration", keys.size());
            redisTemplate.delete(keys);
        }
        redisTemplate.opsForValue().set(MIGRATION_MARKER, "done");
    }
}
