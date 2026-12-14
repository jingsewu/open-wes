package org.openwes.station.application.business.handler.common;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.openwes.station.domain.entity.WorkStationCache;
import org.openwes.station.domain.repository.WorkStationCacheRepository;
import org.openwes.station.infrastructure.remote.RemoteWorkStationService;
import org.openwes.wes.api.basic.constants.WorkStationStatusEnum;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * The station UI reads workStationStatus from the station cache (GET /api).
 * Pausing only in WES leaves the cached view ONLINE, so the toolbar keeps
 * showing "stop task" and never switches to "start task".
 */
class PauseHandlerTest {

    private final RemoteWorkStationService remoteWorkStationService = mock(RemoteWorkStationService.class);
    private final WorkStationCacheRepository workStationRepository = mock(WorkStationCacheRepository.class);
    private final PauseHandler handler = new PauseHandler(remoteWorkStationService, workStationRepository);

    @Test
    void pausesStationInWesAndPersistsPausedStatusInCache() {
        WorkStationCache cache = cache(WorkStationStatusEnum.ONLINE);
        when(workStationRepository.findById(1L)).thenReturn(cache);

        handler.execute(null, 1L);

        verify(remoteWorkStationService).pause(1L);
        verify(workStationRepository).save(any(WorkStationCache.class));
        assertEquals(WorkStationStatusEnum.PAUSED, savedCache().getWorkStationStatus());
    }

    @Test
    void missingCache_stillPausesStationInWes() {
        when(workStationRepository.findById(1L)).thenReturn(null);

        handler.execute(null, 1L);

        verify(remoteWorkStationService).pause(1L);
        verify(workStationRepository, never()).save(any(WorkStationCache.class));
    }

    private WorkStationCache savedCache() {
        ArgumentCaptor<WorkStationCache> captor = ArgumentCaptor.forClass(WorkStationCache.class);
        verify(workStationRepository).save(captor.capture());
        return captor.getValue();
    }

    private WorkStationCache cache(WorkStationStatusEnum status) {
        WorkStationCache cache = new WorkStationCache();
        cache.setId(1L);
        cache.setWorkStationStatus(status);
        return cache;
    }
}
