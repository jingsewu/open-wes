import * as React from "react"
import { render as renderSchema, replaceText } from "amis"
import { IMainStore } from "@/stores"
import { getEnv } from "mobx-state-tree"
import { inject, observer } from "mobx-react"
import { withRouter, RouteComponentProps } from "react-router"
import * as qs from "qs"
import { Action } from "amis/lib/types"
import * as cn from "../locales/zh-cn.json"
import * as en from "../locales/en-us.json"

interface RendererProps {
    schema?: any
    [propName: string]: any
}

const lang: Record<string, any> = {
    "zh-CN": cn,
    "en-US": en
}

/**
 * AMIS CRUD `syncLocation` serialises the whole CRUD query — including static
 * defaultParams such as searchIdentity/showColumns/searchObject — into the URL.
 * Those are API plumbing, not filters: drop them so deep links stay short
 * (?inboundPlanOrderStatus=NEW) and never carry the column schema.
 */
const STATIC_QUERY_KEYS = new Set([
    "searchIdentity",
    "showColumns",
    "searchObject",
    "orderBy",
    "orderDir"
])

function stripStaticQueryParams(link: string): string {
    const queryIndex = link.indexOf("?")
    if (queryIndex < 0) {
        return link
    }
    const hashIndex = link.indexOf("#", queryIndex)
    const path = link.slice(0, queryIndex)
    const queryString = link.slice(queryIndex + 1, hashIndex >= 0 ? hashIndex : undefined)
    const hash = hashIndex >= 0 ? link.slice(hashIndex) : ""
    const query = qs.parse(queryString)
    let removed = false
    Object.keys(query).forEach((key) => {
        if (STATIC_QUERY_KEYS.has(key.split("[")[0])) {
            delete query[key]
            removed = true
        }
    })
    if (!removed) {
        return link
    }
    const rest = qs.stringify(query)
    return rest ? `${path}?${rest}${hash}` : `${path}${hash}`
}

@inject("store")
// @ts-ignore
@withRouter
@observer
export default class AMisRenderer extends React.Component<RendererProps, any> {
    env: any = null
    private rendererInstance: any = null

    handleAction = (e: any, action: Action) => {
        this.env.alert(`Unrecognized action: ${JSON.stringify(action)}`)
    }

    componentWillUnmount() {
        // Release refs. React handles actual DOM/component teardown.
        // renderSchema() returns a ReactElement, not a class instance,
        // so destroy()/dispose() should never be called on it.
        this.rendererInstance = null
        this.env = null
    }

    constructor(props: RendererProps) {
        super(props)
        const store = props.store as IMainStore
        const fetcher = getEnv(store).fetcher
        const notify = getEnv(store).notify
        const alert = getEnv(store).alert
        const confirm = getEnv(store).confirm
        const copy = getEnv(store).copy
        const apiHost = getEnv(store).apiHost
        const getModalContainer = getEnv(store).getModalContainer
        const history = props.history

        const normalizeLink = (to: string) => {
            if (/^\/api\//.test(to)) {
                return to
            }
            to = to || ""
            const location = history.location
            if (to && to[0] === "#") {
                to = location.pathname + location.search + to
            } else if (to && to[0] === "?") {
                to = location.pathname + to
            }
            const idx = to.indexOf("?")
            const idx2 = to.indexOf("#")
            let pathname = ~idx
                ? to.substring(0, idx)
                : ~idx2
                ? to.substring(0, idx2)
                : to
            let search = ~idx ? to.substring(idx, ~idx2 ? idx2 : undefined) : ""
            let hash = ~idx2 ? to.substring(idx2) : ""
            if (!pathname) {
                pathname = location.pathname
            } else if (pathname[0] != "/" && !/^https?\:\/\//.test(pathname)) {
                let relativeBase = location.pathname
                const paths = relativeBase.split("/")
                paths.pop()
                let m
                while ((m = /^\.\.?\//.exec(pathname))) {
                    if (m[0] === "../") {
                        paths.pop()
                    }
                    pathname = pathname.substring(m[0].length)
                }
                pathname = paths.concat(pathname).join("/")
            }
            return pathname + search + hash
        }

        // todo，这个过程可以 cache
        this.env = {
            session: "global",
            updateLocation:
                props.updateLocation ||
                ((location: string, replace: boolean) => {
                    if (location === "goBack") {
                        return history.goBack()
                    }
                    history[replace ? "replace" : "push"](
                        stripStaticQueryParams(normalizeLink(location))
                    )
                }),
            isCurrentUrl: (to: string) => {
                const link = normalizeLink(to)
                const location = history.location
                let pathname = link
                let search = ""
                const idx = link.indexOf("?")
                if (~idx) {
                    pathname = link.substring(0, idx)
                    search = link.substring(idx)
                }
                if (search) {
                    if (pathname !== location.pathname || !location.search) {
                        return false
                    }
                    const query = qs.parse(search.substring(1))
                    const currentQuery = qs.parse(location.search.substring(1))
                    return Object.keys(query).every(
                        (key) => query[key] === currentQuery[key]
                    )
                } else if (pathname === location.pathname) {
                    return true
                }
                return false
            },
            jumpTo:
                props.jumpTo ||
                ((to: string, action?: any) => {
                    if (to === "goBack") {
                        return history.goBack()
                    }
                    to = normalizeLink(to)
                    if (action && action.actionType === "url") {
                        action.blank === false
                            ? (window.location.href = to)
                            : window.open(to)
                        return
                    }
                    if (/^https?:\/\//.test(to)) {
                        window.location.replace(to)
                    } else {
                        history.push(to)
                    }
                }),
            fetcher,
            notify,
            alert,
            confirm,
            copy,
            apiHost,
            getModalContainer
        }
    }

    render() {
        const { schema, store, onAction, ...rest } = this.props
        this.rendererInstance = renderSchema(
            schema,
            {
                // onAction: onAction || this.handleAction,
                onAction: onAction,
                theme: store && store.theme,
                locale: store && store.locale,
                ...rest
            },
            { ...this.env, replaceText: lang[store.locale] || lang["zh-CN"] }
        )
        return this.rendererInstance
    }
}
