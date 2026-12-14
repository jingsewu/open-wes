import type {WorkStationConfig} from "@/pages/wms/station/instances/types"
import type {ReactChild, ReactChildren} from "react"
import React, {useCallback, useEffect, useRef, useState} from "react"
import Body from "./body"
import Toolbar from "./toolbar"
import Header from "./header"

type WorkStationLayoutProps = Omit<
    WorkStationConfig<string>,
    "operationMap" | "layout" | "type"
> & {
    children: ReactChild | ReactChildren
}

const WorkStationLayout = (props: WorkStationLayoutProps) => {
    const {title, actions, stepsDescribe, children, extraTitleInfo, fullscreen} =
        props
    const shellRef = useRef<HTMLDivElement>(null)
    const [isFullscreen, setIsFullscreen] = useState(false)

    useEffect(() => {
        const handleFullscreenChange = () => {
            setIsFullscreen(document.fullscreenElement === shellRef.current)
        }
        document.addEventListener("fullscreenchange", handleFullscreenChange)
        return () =>
            document.removeEventListener(
                "fullscreenchange",
                handleFullscreenChange
            )
    }, [])

    const handleToggleFullscreen = useCallback(async () => {
        const shell = shellRef.current
        if (!shell) return
        try {
            if (document.fullscreenElement === shell) {
                await document.exitFullscreen()
            } else {
                await shell.requestFullscreen()
            }
        } catch {
            // Fullscreen requests can be rejected by the browser (for example,
            // when not triggered by a user gesture or disabled by policy).
        }
    }, [])

    return (
        <div className="workstation-shell" ref={shellRef}>
            <Header
                extraTitleInfo={extraTitleInfo}
                title={title}
                stepsDescribe={stepsDescribe}
                fullscreen={fullscreen}
                isFullscreen={isFullscreen}
                onToggleFullscreen={handleToggleFullscreen}
            />
            <Toolbar actions={actions}/>
            <Body>{children}</Body>
        </div>
    )
}

export default WorkStationLayout
