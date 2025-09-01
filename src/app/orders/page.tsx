"use client";
import { Container, Heading, Table, Button, Alert, Input } from "@medusajs/ui";
import { useQuery } from "@tanstack/react-query";
import { sdk } from "@/app/lib/sdk";
import React, { useState, useMemo } from "react";
import { OrderFulfillmentDetails } from "@/app/components/orders";
import { Toaster } from "react-hot-toast";
// import { AdminOrder } from "@medusajs/types";

const Orders = () => {
  const [selectedOrderIdForFulfillment, setSelectedOrderIdForFulfillment] =
    useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const ORDERS_PER_PAGE = 50;

  const { data, isLoading, error } = useQuery({
    queryFn: () =>
      sdk.admin.order.list({
        limit: ORDERS_PER_PAGE,
        offset: (currentPage - 1) * ORDERS_PER_PAGE,
        order: "-created_at",
        region_id: "1",
        fields:
          "id,display_id,created_at,total,currency_code,status,fulfillment_status,payment_status,items,customer_id,metadata,*customer,*payment_collections",
      }),
    queryKey: ["admin", "orders", "list", currentPage],
  });

  console.log(data);

  const totalOrders = data?.count || 0;
  const totalPages = Math.ceil(totalOrders / ORDERS_PER_PAGE);

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  const handlePreviousPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const filteredOrders = useMemo(() => {
    let orders =
      data?.orders.filter((order) => order.payment_status !== "authorized") ||
      [];

    if (searchQuery) {
      orders = orders.filter((order) => {
        const customerName =
          `${order.customer?.first_name} ${order.customer?.last_name}`.toLowerCase();
        const companyName = order.customer?.company_name?.toLowerCase() || "";
        const searchTerm = searchQuery.toLowerCase();

        return (
          customerName.includes(searchTerm) || companyName.includes(searchTerm)
        );
      });
    }

    return orders;
  }, [data?.orders, searchQuery]);

  const processedDisplayOrders = useMemo(() => {
    if (!filteredOrders || filteredOrders.length === 0) return [];

    type OrderWithChildren = any & {
      children: any[];
      isNestedChild: boolean;
      isOrphan: boolean;
    };

    const orderMap: Map<string, OrderWithChildren> = new Map();
    filteredOrders.forEach((order) => {
      orderMap.set(order.id, {
        ...order,
        children: [],
        isNestedChild: false,
        isOrphan: false,
      });
    });

    orderMap.forEach((currentOrderData) => {
      const parentId = currentOrderData.metadata?.parent_order_id as
        | string
        | undefined;
      if (parentId) {
        if (orderMap.has(parentId)) {
          const parentOrderData = orderMap.get(parentId);

          if (!parentOrderData) {
            return;
          }

          parentOrderData.children.push(currentOrderData);
          currentOrderData.isNestedChild = true;
        } else {
          currentOrderData.isOrphan = true;
        }
      }
    });

    const displayableRoots: OrderWithChildren[] = [];
    orderMap.forEach((currentOrderData) => {
      if (!currentOrderData.isNestedChild) {
        displayableRoots.push(currentOrderData);
      }
    });

    displayableRoots.sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

    displayableRoots.forEach((order) => {
      if (order.children.length > 0) {
        order.children.sort(
          (a, b) =>
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );
      }
    });

    return displayableRoots;
  }, [filteredOrders]);

  const handleViewFulfillmentDetails = (orderId: string) => {
    setSelectedOrderIdForFulfillment(orderId);
  };

  const handleCloseFulfillmentDetails = () => {
    setSelectedOrderIdForFulfillment(null);
  };

  const selectedOrderForDetails = useMemo(() => {
    if (!selectedOrderIdForFulfillment || !filteredOrders) return null;
    return (
      filteredOrders.find(
        (order) => order.id === selectedOrderIdForFulfillment
      ) || null
    );
  }, [selectedOrderIdForFulfillment, filteredOrders]);

  return (
    <>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 5000,
          success: {
            iconTheme: { primary: "green", secondary: "white" },
          },
          error: {
            iconTheme: { primary: "red", secondary: "white" },
          },
        }}
      />

      {selectedOrderIdForFulfillment ? (
        (() => {
          if (isLoading && !selectedOrderForDetails) {
            return (
              <Container className="flex items-center justify-center py-12">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-ui-fg-interactive mx-auto mb-3"></div>
                  <p className="text-ui-fg-subtle">Loading order details...</p>
                </div>
              </Container>
            );
          }

          if (selectedOrderForDetails) {
            return (
              <OrderFulfillmentDetails
                order={selectedOrderForDetails}
                onClose={handleCloseFulfillmentDetails}
              />
            );
          }

          if (!isLoading && !selectedOrderForDetails) {
            return (
              <Container className="p-6">
                <Alert variant="error" className="mb-4">
                  Error: Selected order not found. It might have been removed,
                  filtered out, or an error occurred.
                </Alert>
                <Button
                  variant="secondary"
                  onClick={handleCloseFulfillmentDetails}
                >
                  Back to Orders List
                </Button>
              </Container>
            );
          }
          return null;
        })()
      ) : (
        <Container className="divide-y p-0">
          <div className="flex items-center justify-between px-6 py-6 bg-gradient-to-r from-ui-bg-base to-ui-bg-subtle border-b border-ui-border-base">
            <div>
              <Heading level="h1" className="text-ui-fg-base mb-1">
                Order Fulfillment
              </Heading>
              <p className="text-sm text-ui-fg-muted">
                Manage and process order fulfillments
              </p>
            </div>
          </div>

          {/* Search Bar */}
          <div className="px-6 py-4 flex items-center gap-x-2">
            <Input
              type="text"
              placeholder="Search by customer name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <Button variant="secondary" onClick={() => setSearchQuery("")}>
              Clear
            </Button>
          </div>

          {isLoading && (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-ui-fg-interactive mx-auto mb-3"></div>
                <p className="text-ui-fg-subtle">Loading orders...</p>
              </div>
            </div>
          )}

          {error && (
            <div className="p-6">
              <div className="bg-ui-bg-error-subtle border border-ui-border-error rounded-lg p-4">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <svg
                      className="h-5 w-5 text-ui-fg-error"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.257 7.303a.75.75 0 00-1.06 1.06L8.94 10l-1.743 1.637a.75.75 0 101.06 1.06L10 11.06l1.743 1.637a.75.75 0 101.06-1.06L11.06 10l1.743-1.637a.75.75 0 00-1.06-1.06L10 8.94 8.257 7.303z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <h3 className="text-sm font-medium text-ui-fg-error">
                      Error loading orders
                    </h3>
                    <p className="text-sm text-ui-fg-error mt-1">
                      {error.message}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {!isLoading &&
            !error &&
            processedDisplayOrders &&
            processedDisplayOrders.length > 0 && (
              <>
                <div className="px-6 py-4">
                  <div className="rounded-lg shadow-sm border border-ui-border-base overflow-x-auto">
                    <Table>
                      <Table.Header className="bg-ui-bg-subtle">
                        <Table.Row>
                          <Table.HeaderCell className="font-semibold text-ui-fg-base">
                            Order ID
                          </Table.HeaderCell>
                          <Table.HeaderCell className="font-semibold text-ui-fg-base">
                            Ordered By
                          </Table.HeaderCell>
                          <Table.HeaderCell className="font-semibold text-ui-fg-base">
                            Date
                          </Table.HeaderCell>
                          <Table.HeaderCell className="text-right font-semibold text-ui-fg-base">
                            Payment Status
                          </Table.HeaderCell>
                          <Table.HeaderCell className="font-semibold text-ui-fg-base">
                            Fulfillment Status
                          </Table.HeaderCell>
                          <Table.HeaderCell className="font-semibold text-ui-fg-base">
                            Mediated
                          </Table.HeaderCell>
                          <Table.HeaderCell className="text-right font-semibold text-ui-fg-base">
                            Actions
                          </Table.HeaderCell>
                        </Table.Row>
                      </Table.Header>
                      <Table.Body>
                        {processedDisplayOrders.map((order: any) => (
                          <React.Fragment key={order.id}>
                            {/* Parent or Root Order Row */}
                            <Table.Row>
                              <Table.Cell className="font-medium text-ui-fg-base">
                                {order.isOrphan && (
                                  <span
                                    title="Parent order not in current filtered list"
                                    className="mr-1 text-yellow-500 text-xs font-normal italic"
                                  >
                                    {order.metadata.parent_display_id ||
                                      "(Orphan)"}
                                  </span>
                                )}
                                #{order.display_id}
                              </Table.Cell>
                              <Table.Cell className="text-ui-fg-subtle">
                                {order.customer.company_name ||
                                  order.customer.first_name +
                                    " " +
                                    order.customer.last_name}
                              </Table.Cell>
                              <Table.Cell className="text-ui-fg-subtle">
                                {new Date(
                                  order.created_at
                                ).toLocaleDateString()}
                              </Table.Cell>
                              <Table.Cell className="text-right font-semibold text-ui-fg-base">
                                {order.payment_status}
                              </Table.Cell>
                              <Table.Cell>
                                <span
                                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                                    order.fulfillment_status === "fulfilled"
                                      ? "bg-green-100 text-green-800"
                                      : order.fulfillment_status ===
                                        "partially_fulfilled"
                                      ? "bg-blue-100 text-blue-800"
                                      : order.fulfillment_status ===
                                        "not_fulfilled"
                                      ? "bg-red-100 text-red-800"
                                      : "bg-gray-100 text-gray-800"
                                  }`}
                                >
                                  {order.fulfillment_status?.replace(
                                    /_/g,
                                    " "
                                  ) || "N/A"}
                                </span>
                              </Table.Cell>
                              <Table.Cell>
                                {order.metadata?.mediated
                                  ? order.metadata.by
                                  : "N/A"}
                              </Table.Cell>
                              <Table.Cell className="text-right">
                                <Button
                                  variant="secondary"
                                  size="small"
                                  onClick={() =>
                                    handleViewFulfillmentDetails(order.id)
                                  }
                                  className="transition-all duration-150"
                                >
                                  View / Fulfill
                                </Button>
                              </Table.Cell>
                            </Table.Row>

                            {/* Child Order Rows */}
                            {order.children &&
                              order.children.map((childOrder: any) => (
                                <Table.Row
                                  key={childOrder.id}
                                  className="bg-ui-bg-base-hover"
                                >
                                  <Table.Cell className="font-medium text-ui-fg-base">
                                    <div className="pl-8 flex items-center">
                                      <span className="mr-2 text-ui-fg-muted shrink-0">
                                        ↳
                                      </span>
                                      <span>#{childOrder.display_id}</span>{" "}
                                    </div>
                                  </Table.Cell>
                                  <Table.Cell className="text-ui-fg-subtle">
                                    {childOrder.customer.company_name ||
                                      childOrder.customer.first_name +
                                        " " +
                                        childOrder.customer.last_name}
                                  </Table.Cell>
                                  <Table.Cell className="text-ui-fg-subtle">
                                    {new Date(
                                      childOrder.created_at
                                    ).toLocaleDateString()}
                                  </Table.Cell>
                                  <Table.Cell className="text-right font-semibold text-ui-fg-base">
                                    {childOrder.payment_status}
                                  </Table.Cell>
                                  <Table.Cell>
                                    <span
                                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                                        childOrder.fulfillment_status ===
                                        "fulfilled"
                                          ? "bg-green-100 text-green-800"
                                          : childOrder.fulfillment_status ===
                                            "partially_fulfilled"
                                          ? "bg-blue-100 text-blue-800"
                                          : childOrder.fulfillment_status ===
                                            "not_fulfilled"
                                          ? "bg-red-100 text-red-800"
                                          : "bg-gray-100 text-gray-800"
                                      }`}
                                    >
                                      {childOrder.fulfillment_status?.replace(
                                        /_/g,
                                        " "
                                      ) || "N/A"}
                                    </span>
                                  </Table.Cell>
                                  <Table.Cell>
                                    {childOrder.metadata?.mediated
                                      ? childOrder.metadata.by
                                      : "N/A"}
                                  </Table.Cell>
                                  <Table.Cell className="text-right">
                                    <Button
                                      variant="secondary"
                                      size="small"
                                      onClick={() =>
                                        handleViewFulfillmentDetails(
                                          childOrder.id
                                        )
                                      }
                                      className="transition-all duration-150"
                                    >
                                      View / Fulfill
                                    </Button>
                                  </Table.Cell>
                                </Table.Row>
                              ))}
                          </React.Fragment>
                        ))}
                      </Table.Body>
                    </Table>
                  </div>
                </div>

                <div className="flex items-center justify-between px-6 py-4">
                  <span className="text-sm text-ui-fg-subtle">
                    Page {currentPage} of {totalPages}
                  </span>
                  <div className="flex items-center gap-x-2">
                    <Button
                      variant="secondary"
                      onClick={handlePreviousPage}
                      disabled={currentPage === 1}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={handleNextPage}
                      disabled={currentPage === totalPages}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </>
            )}

          {!isLoading &&
            !error &&
            (!processedDisplayOrders ||
              processedDisplayOrders.length === 0) && (
              <div className="text-center p-6 text-ui-fg-muted">
                No orders match the current filters or an error occurred.
              </div>
            )}
        </Container>
      )}
    </>
  );
};

export default Orders;
