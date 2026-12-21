import schema2component from "@/utils/schema2component"
import {
    api_crud_search_by_warehouseCode,
    api_crud_search_by_warehouseCode_total
} from "@/pages/constantApi"
import {
    auditColumns,
    codeColumn,
    crudPage,
    exportButton,
    numberColumn,
    statusColumn
} from "@/utils/amis/presets"
import { outboundPlanOrderStatus } from "@/utils/amis/statusMaps"

const audit = auditColumns({
    createdSearchable: {
        type: "input-date-range",
        valueFormat: "x"
    }
}).map((column) => ({
    ...column,
    dbField: `o.${String(column.name).replace(
        /[A-Z]/g,
        (letter) => `_${letter.toLowerCase()}`
    )}`
}))

const columns = [
    {
        name: "id",
        label: "ID",
        hidden: true,
        dbField: "d.id"
    },
    {
        name: "warehouseCode",
        label: "table.warehouseCode",
        hidden: true,
        dbField: "o.warehouse_code"
    },
    {
        ...codeColumn("customerOrderNo", "table.customerOrderNo", {
            searchable: true
        }),
        dbField: "o.customer_order_no"
    },
    {
        ...codeColumn("orderNo", "table.orderNo", { searchable: true }),
        dbField: "o.order_no"
    },
    {
        ...codeColumn("ownerCode", "table.productOwner"),
        dbField: "d.owner_code"
    },
    {
        ...codeColumn("skuCode", "table.skuCode"),
        dbField: "d.sku_code"
    },
    {
        name: "skuName",
        label: "table.skuName",
        dbField: "d.sku_name"
    },
    {
        name: "batchAttributes",
        label: "table.batchAttributes",
        dbField: "d.batch_attributes"
    },
    {
        ...numberColumn("qtyRequired", "table.plannedOutboundQuantity"),
        dbField: "d.qty_required"
    },
    {
        ...numberColumn("qtyAllocated", "table.qtyAllocated"),
        dbField: "d.qty_allocated"
    },
    {
        ...numberColumn("qtyUnallocated", "table.qtyUnallocated"),
        dbField: "d.qty_required - d.qty_allocated"
    },
    {
        ...statusColumn("outboundPlanOrderStatus", "table.status", {
            ...outboundPlanOrderStatus,
            searchable: {
                type: "select",
                source: "${dictionary.OutboundPlanOrderStatus}"
            }
        }),
        dbField: "o.outbound_plan_order_status"
    },
    {
        name: "abnormalReason",
        label: "skuArea.abnormalCause",
        dbField: "o.abnormal_reason"
    },
    ...audit
]

const schema = crudPage({
    title: "unallocatedOutbound.title",
    name: "OutboundUnallocatedTable",
    searchIdentity: "WOutboundUnallocatedOrder",
    api: api_crud_search_by_warehouseCode,
    columns,
    searchObject: {
        tables:
            "w_outbound_plan_order_detail d " +
            "join w_outbound_plan_order o on d.outbound_plan_order_id = o.id",
        where:
            "d.qty_required > d.qty_allocated " +
            "and o.outbound_plan_order_status != 'CANCELED' " +
            "and d.outbound_plan_order_detail_status != 'CANCELED'"
    },
    orderBy: "o.create_time desc",
    tableActions: [
        exportButton({
            api: api_crud_search_by_warehouseCode_total,
            filename: "unallocated_outbound_orders"
        })
    ],
    empty: "emptyState.unallocatedOutbound"
})

export default schema2component(schema)
