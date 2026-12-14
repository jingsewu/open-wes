package org.openwes.station.application.business.handler.common;

import org.openwes.station.api.constants.ApiCodeEnum;
import org.openwes.station.application.business.handler.IBusinessHandler;
import org.openwes.station.domain.entity.WorkStationCache;
import org.openwes.station.domain.repository.WorkStationCacheRepository;
import org.openwes.station.infrastructure.remote.RemoteWorkStationService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class ResumeHandler implements IBusinessHandler<String> {

    private final RemoteWorkStationService remoteWorkStationService;
    private final WorkStationCacheRepository workStationCacheRepository;

    @Override
    public void execute(String body, Long workStationId) {
        remoteWorkStationService.resume(workStationId);

        // The station view is served from the cache, so mirror the status there;
        // otherwise the UI keeps showing the station as PAUSED.
        WorkStationCache workStationCache = workStationCacheRepository.findById(workStationId);
        if (workStationCache == null) {
            return;
        }
        workStationCache.resume();
        workStationCacheRepository.save(workStationCache);
    }

    @Override
    public ApiCodeEnum getApiCode() {
        return ApiCodeEnum.RESUME;
    }

    @Override
    public Class<String> getParameterClass() {
        return String.class;
    }
}
