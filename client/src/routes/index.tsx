import * as React from "react"
import { ToastComponent, AlertComponent } from "amis"
import { Route, Switch, Redirect, BrowserRouter } from "react-router-dom"
import { observer } from "mobx-react"
import { ConfigProvider } from "antd"
import zhCN from "antd/lib/locale/zh_CN"
import enUS from "antd/lib/locale/en_US"
import { IMainStore } from "@/stores"
import Login from "../pages/Login"
import Index from "../pages"

import "froala-editor/css/froala_style.min.css"
import "froala-editor/css/froala_editor.pkgd.min.css"

export default observer(function ({ store }: { store: IMainStore }) {
    return (
        <BrowserRouter>
            <ConfigProvider locale={store.locale === "en-US" ? enUS : zhCN}>
                <div className="routes-wrapper">
                    <ToastComponent
                        key="toast"
                        position={"top-center"}
                        theme={store.theme}
                    />
                    <AlertComponent key="alert" theme={store.theme} />
                    <Switch>
                        <Route path={`/login`} component={Login} />
                        <Route path={""} component={Index} />
                    </Switch>
                </div>
            </ConfigProvider>
        </BrowserRouter>
    )
})
