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
 * Mirrors {@link PauseHandlerTest}: resuming must also refresh the cached view
 * status, otherwise the station stays stuck showing PAUSED.
 */
class ResumeHandlerTest {

    private final RemoteWorkStationService remoteWorkStationService = mock(RemoteWorkStationService.class);
    private final WorkStationCacheRepository workStationRepository = mock(WorkStationCacheRepository.class);
    private final ResumeHandler handler = new ResumeHandler(remoteWorkStationService, workStationRepository);

    @Test
    void resumesStationInWesAndPersistsOnlineStatusInCache() {
        WorkStationCache cache = cache(WorkStationStatusEnum.PAUSED);
        when(workStationRepository.findById(1L)).thenReturn(cache);

        handler.execute(null, 1L);

        verify(remoteWorkStationService).resume(1L);
        verify(workStationRepository).save(any(WorkStationCache.class));
        assertEquals(WorkStationStatusEnum.ONLINE, savedCache().getWorkStationStatus());
    }

    @Test
    void missingCache_stillResumesStationInWes() {
        when(workStationRepository.findById(1L)).thenReturn(null);

        handler.execute(null, 1L);

        verify(remoteWorkStationService).resume(1L);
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
