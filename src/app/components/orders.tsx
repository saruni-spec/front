"use client";
import { Button, Text, Input, Alert, clx, Badge } from "@medusajs/ui";
import { useQuery } from "@tanstack/react-query";
import React, { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { sdk } from "@/app/lib/sdk";

type OrderFulfillmentDetailsProps = { order: any; onClose: () => void };
type FulfillmentQuantities = { [itemId: string]: string };
type SubstituteQuantities = {
  [variantId: string]: any;
};

interface ProductVariantSubstitutesProps {
  productId: string;
  excludeVariantSku: string | null;
  quantities: SubstituteQuantities;
  onQuantityChange: (value: string, variant: any) => void;
}

// const baseUrl = process.env.MEDUSA_BACKEND_URL || "https://coolcatch.shop";
const baseUrl = "http://localhost:9000";

const ProductVariantSubstitutes = ({
  productId,
  excludeVariantSku,
  quantities,
  onQuantityChange,
}: ProductVariantSubstitutesProps) => {
  const { data, isLoading, isError } = useQuery({
    queryFn: () => sdk.admin.product.listVariants(productId),
    queryKey: ["product-variants", productId],
  });

  const substituteVariants =
    data?.variants.filter((v) => v.sku !== excludeVariantSku) || [];

  if (isLoading)
    return (
      <div className="p-4 text-center">
        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-ui-fg-interactive mx-auto mb-2"></div>
        <Text size="small" className="text-ui-fg-muted">
          Loading variants...
        </Text>
      </div>
    );

  if (isError)
    return (
      <div className="p-3">
        <Alert variant="error">Failed to load variants.</Alert>
      </div>
    );

  if (substituteVariants.length === 0) {
    return (
      <div className="p-4 text-center">
        <Text size="small" className="text-ui-fg-muted">
          No substitute variants available
        </Text>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {substituteVariants.map((variant: any) => (
        <div
          key={variant.id}
          className="flex items-center justify-between p-3 rounded-md border border-ui-border-base bg-ui-bg-subtle"
        >
          <Text size="small" className="text-ui-fg-base">
            {variant.title}
          </Text>
          <Input
            type="number"
            min="0"
            placeholder="0"
            value={quantities[variant.id]?.quantity?.toString() || ""}
            onChange={(e) => {
              onQuantityChange(e.target.value, variant);
            }}
            className="w-16 text-center"
            size="small"
          />
        </div>
      ))}
    </div>
  );
};

type PaymentComponentProps = {
  order: any;
};

const PaymentComponent: React.FC<PaymentComponentProps> = ({ order }) => {
  const [partialAmount, setPartialAmount] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [mobileAmount, setMobileAmount] = useState("");
  const queryClient = useQueryClient();

  const makePaymentMutation = useMutation({
    mutationFn: async (payload: {
      order_id: string;
      amount: number;
      completePayment: boolean;
      mobileNumber?: string;
    }) => {
      const response = await fetch(`${baseUrl}/admin/make_payments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Payment failed");
      }

      return response.json();
    },
    onSuccess: (data, variables) => {
      toast.success(
        `Payment of ${variables.amount} for order #${order.display_id} processed successfully!`
      );
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "order", order.id] });
    },
    onError: (error: Error) => {
      toast.error(`Error: ${error.message}`);
    },
  });

  const handlePartialPayment = () => {
    const amount = parseFloat(partialAmount);
    if (!amount || amount <= 0) {
      toast.error("Please enter a valid partial payment amount.");
      return;
    }
    makePaymentMutation.mutate({
      order_id: order.id,
      amount,
      completePayment: order.total - amount === 0,
    });
  };

  const handleMobilePayment = () => {
    const amount = parseFloat(mobileAmount);
    if (!mobileNumber) {
      toast.error("Please enter a mobile number.");
      return;
    }
    if (!amount || amount <= 0) {
      toast.error("Please enter a valid mobile payment amount.");
      return;
    }
    makePaymentMutation.mutate({
      order_id: order.id,
      amount,
      completePayment: order.total - amount === 0,
      mobileNumber,
    });
  };

  return (
    <div className="space-y-4">
      {/* All payments currently made */}
      <div className="rounded-lg border border-ui-border-base bg-ui-bg-base overflow-hidden">
        <div className="divide-y divide-ui-border-base">
          {order.payment_collections.map((payment) => (
            <div key={payment.id} className="p-4 sm:p-6 space-y-3">
              <Text
                weight="plus"
                className="text-ui-fg-base text-lg sm:text-xl block"
              >
                {payment.amount}
              </Text>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                {payment.metadata?.type && (
                  <Text size="small" className="text-ui-fg-muted">
                    {payment.metadata.type}
                  </Text>
                )}
                {payment.metadata?.phone_number && (
                  <Text size="small" className="text-ui-fg-muted">
                    {payment.metadata.phone_number}
                  </Text>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Partial Payment */}
      <div className="p-4 rounded-lg border border-ui-border-base bg-ui-bg-base">
        <Text weight="plus" className="text-ui-fg-base mb-3">
          Cash Payment
        </Text>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <Input
            placeholder="Enter amount"
            type="number"
            value={partialAmount}
            onChange={(e) => setPartialAmount(e.target.value)}
            disabled={makePaymentMutation.isPending}
            className="flex-1"
          />
          <Button
            variant="secondary"
            onClick={handlePartialPayment}
            isLoading={makePaymentMutation.isPending}
            className="w-full sm:w-auto"
          >
            Submit
          </Button>
        </div>
      </div>

      {/* Mobile Payment */}
      <div className="p-4 rounded-lg border border-ui-border-base bg-ui-bg-base">
        <Text weight="plus" className="text-ui-fg-base mb-3">
          Mobile Payment
        </Text>
        <div className="space-y-3">
          <Input
            placeholder="Enter last 5 digits of MPESA transaction"
            type="text"
            maxLength={5}
            value={mobileNumber}
            onChange={(e) => setMobileNumber(e.target.value)}
            disabled={makePaymentMutation.isPending}
          />
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <Input
              placeholder="Enter amount"
              type="number"
              value={mobileAmount}
              onChange={(e) => setMobileAmount(e.target.value)}
              disabled={makePaymentMutation.isPending}
              className="flex-1"
            />
            <Button
              variant="secondary"
              onClick={handleMobilePayment}
              isLoading={makePaymentMutation.isPending}
              className="w-full sm:w-auto"
            >
              Submit
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const OrderFulfillmentDetails: React.FC<
  OrderFulfillmentDetailsProps
> = ({ order, onClose }) => {
  const [fulfillmentQuantities, setFulfillmentQuantities] =
    useState<FulfillmentQuantities>({});
  const [substituteQuantities, setSubstituteQuantities] =
    useState<SubstituteQuantities>({});
  const [expandedItemIds, setExpandedItemIds] = useState<Set<string>>(
    new Set()
  );
  const [activeTab, setActiveTab] = useState<"fulfill" | "payment">("fulfill");

  useEffect(() => {
    const initialQuantities: FulfillmentQuantities = {};
    order.items?.forEach((item: any) => {
      initialQuantities[item.id] = "0";
    });
    setFulfillmentQuantities(initialQuantities);
  }, [order.items]);

  const handleFulfillmentQuantityChange = (itemId: string, value: string) => {
    if (/^\d*$/.test(value))
      setFulfillmentQuantities((prev) => ({ ...prev, [itemId]: value }));
  };

  const handleSubstituteQuantityChange = (
    newQuantityStr: string,
    variant: any
  ) => {
    if (!/^\d*$/.test(newQuantityStr)) {
      return;
    }

    const quantity = parseInt(newQuantityStr, 10);

    setSubstituteQuantities((prev) => {
      const newState = { ...prev };
      if (newQuantityStr === "" || isNaN(quantity) || quantity <= 0) {
        delete newState[variant.id];
      } else {
        variant.quantity = quantity;
        newState[variant.id] = variant;
      }
      return newState;
    });
  };

  const toggleExpandSubstitutes = (itemId: string) => {
    setExpandedItemIds((prev) => {
      const newSet = new Set(prev);
      newSet.has(itemId) ? newSet.delete(itemId) : newSet.add(itemId);
      return newSet;
    });
  };

  const queryClient = useQueryClient();

  const createOriginalFulfillmentMutation = useMutation({
    mutationFn: (payload: {
      orderId: string;
      items: { id: string; quantity: number }[];
    }) => {
      const result = sdk.admin.order
        .createFulfillment(payload.orderId, {
          items: payload.items,
        })
        .then((res) => {
          return res;
        })
        .catch((err) => {
          console.error("Error creating fulfillment:", err);
          throw err;
        });
      return result;
    },
    onSuccess: () => {
      toast.success(
        `Fulfillment created for original items in order #${order.display_id}.`
      );
      queryClient.invalidateQueries({ queryKey: ["admin", "orders", "list"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "order", order.id] });
    },
    onError: (error: Error) => {
      toast.error(`Error fulfilling original items: ${error.message}`);
    },
  });

  const createSubstituteOrderAndFulfillMutation = useMutation({
    mutationFn: async (payload: {
      originalOrderData: any;
      substituteItems: any[];
    }) => {
      const { originalOrderData, substituteItems } = payload;

      const draftOrderPayload: any = {
        parent_order_id: originalOrderData.id,
        customer_id: originalOrderData.customer_id,
        items: substituteItems,
      };

      const response = await fetch(`${baseUrl}/admin/order_change`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(draftOrderPayload),
      });
      console.log("Substitute Draft Order created:", response);

      return response;
    },
    onSuccess: () => {
      toast.success(
        `Substitute items processed into a new order (linked to #${order.display_id}) and fulfilled.`
      );
      queryClient.invalidateQueries({ queryKey: ["admin", "orders", "list"] });
    },
    onError: (error: Error) => {
      toast.error(`Error processing substitute items: ${error.message}`);
    },
  });

  const handleSubmitFulfillment = async () => {
    const originalItemsToFulfill = Object.entries(fulfillmentQuantities)
      .map(([itemId, qtyStr]) => ({
        id: itemId,
        quantity: parseInt(qtyStr, 10) || 0,
      }))
      .filter((item) => item.quantity > 0);

    const substituteItemsToFulfill = Object.entries(substituteQuantities)
      .map(([variantId, itemData]) => ({
        ...itemData,
        variant_id: variantId,
      }))
      .filter((item) => item.quantity > 0);

    if (
      originalItemsToFulfill.length === 0 &&
      substituteItemsToFulfill.length === 0
    ) {
      toast.error("No quantities have been entered for fulfillment.");
      return;
    }

    let allOperationsSuccessful = true;
    let operationsAttempted = 0;

    if (originalItemsToFulfill.length > 0) {
      operationsAttempted++;
      try {
        await createOriginalFulfillmentMutation.mutateAsync({
          orderId: order.id,
          items: originalItemsToFulfill,
        });
      } catch (e) {
        allOperationsSuccessful = false;
      }
    }

    if (substituteItemsToFulfill.length > 0) {
      operationsAttempted++;
      try {
        await createSubstituteOrderAndFulfillMutation.mutateAsync({
          originalOrderData: order,
          substituteItems: substituteItemsToFulfill,
        });
      } catch (e) {
        allOperationsSuccessful = false;
      }
    }

    if (operationsAttempted > 0 && allOperationsSuccessful) {
      onClose();
      setFulfillmentQuantities({});
      setSubstituteQuantities({});
    }
  };

  return (
    <div className="bg-gradient-to-b from-ui-bg-base to-ui-bg-subtle min-h-screen">
      {/* Header */}
      <div className="px-4 sm:px-6 py-4 bg-ui-bg-base border-b border-ui-border-base sticky top-0 z-10">
        <div className="flex flex-col sm:flex-row justify-between sm:items-center">
          <div className="mb-4 sm:mb-0">
            <Text size="large" weight="plus" className="text-ui-fg-base mb-1">
              Order Processing
            </Text>
            <div className="flex items-center gap-2">
              <Badge>Order #{order.display_id}</Badge>
              <Text size="small" className="text-ui-fg-muted">
                Fulfill items and process payments
              </Text>
            </div>
          </div>
          <Button variant="secondary" size="small" onClick={onClose}>
            <svg
              className="w-4 h-4 mr-1"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
            Close
          </Button>
        </div>

        {/* Tab Navigation */}
        <div className="flex gap-1 mt-4 p-1 bg-ui-bg-subtle rounded-lg">
          <button
            onClick={() => setActiveTab("fulfill")}
            className={clx(
              "flex-1 px-4 py-2 rounded-md text-sm font-medium transition-colors",
              activeTab === "fulfill"
                ? "bg-ui-bg-base text-ui-fg-base shadow-sm"
                : "text-ui-fg-muted hover:text-ui-fg-base"
            )}
          >
            <svg
              className="w-4 h-4 inline mr-2"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
            Fulfillment
          </button>
          <button
            onClick={() => setActiveTab("payment")}
            className={clx(
              "flex-1 px-4 py-2 rounded-md text-sm font-medium transition-colors",
              activeTab === "payment"
                ? "bg-ui-bg-base text-ui-fg-base shadow-sm"
                : "text-ui-fg-muted hover:text-ui-fg-base"
            )}
          >
            <svg
              className="w-4 h-4 inline mr-2"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"
              />
            </svg>
            Payment
          </button>
        </div>
      </div>

      <div className="p-4 sm:p-6">
        {activeTab === "fulfill" ? (
          <div className="space-y-6">
            {/* Order Items */}
            <div className="space-y-4">
              <Text size="large" weight="plus" className="text-ui-fg-base">
                Order Items
              </Text>

              {order.items.map((item: any) => {
                const orderedQty = item.quantity;
                const fulfilledQty = item.detail?.fulfilled_quantity ?? 0;
                const remainingQty = Math.max(0, orderedQty - fulfilledQty);
                const currentInputStr = fulfillmentQuantities[item.id] || "0";
                const currentInputQty = parseInt(currentInputStr, 10) || 0;
                const isOverfilling = currentInputQty > remainingQty;
                const isExpanded = expandedItemIds.has(item.id);

                return (
                  <div
                    key={item.id}
                    className="bg-ui-bg-base rounded-lg border border-ui-border-base overflow-hidden"
                  >
                    {/* Main Item Row */}
                    <div className="p-4">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between">
                        <div className="flex-1 mb-4 sm:mb-0">
                          <Text className="font-medium text-ui-fg-base mb-2">
                            {item.title}
                          </Text>

                          {/* Quantity Status */}
                          <div className="flex flex-wrap items-center gap-4 mb-3">
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-ui-fg-muted">
                                Ordered:
                              </span>
                              <div className="inline-flex items-center justify-center w-8 h-8 bg-ui-bg-subtle rounded-full">
                                <Text size="small" className="font-semibold">
                                  {orderedQty}
                                </Text>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-ui-fg-muted">
                                Fulfilled:
                              </span>
                              <div className="inline-flex items-center justify-center w-8 h-8 bg-green-50 text-green-700 rounded-full">
                                <Text size="small" className="font-semibold">
                                  {fulfilledQty}
                                </Text>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-ui-fg-muted">
                                Remaining:
                              </span>
                              <div
                                className={`inline-flex items-center justify-center w-8 h-8 rounded-full ${
                                  remainingQty > 0
                                    ? "bg-orange-50 text-orange-700"
                                    : "bg-gray-50 text-gray-700"
                                }`}
                              >
                                <Text size="small" className="font-semibold">
                                  {remainingQty}
                                </Text>
                              </div>
                            </div>
                          </div>

                          {/* Fulfill Input */}
                          <div className="flex items-center gap-3">
                            <Text
                              size="small"
                              className="text-ui-fg-muted whitespace-nowrap"
                            >
                              Fulfill now:
                            </Text>
                            <Input
                              type="number"
                              min="0"
                              value={currentInputStr}
                              onChange={(e) =>
                                handleFulfillmentQuantityChange(
                                  item.id,
                                  e.target.value
                                )
                              }
                              placeholder="0"
                              className={clx(
                                "w-20 text-center font-semibold",
                                isOverfilling &&
                                  "border-orange-500 focus:border-orange-500 ring-1 ring-orange-500"
                              )}
                            />
                            {isOverfilling && (
                              <Alert variant="warning" className="flex-1">
                                <Text size="small">
                                  Exceeds remaining quantity
                                </Text>
                              </Alert>
                            )}
                          </div>
                        </div>

                        {/* Add Substitutes Button */}
                        <div className="ml-0 sm:ml-4">
                          <Button
                            variant="secondary"
                            size="small"
                            onClick={() => toggleExpandSubstitutes(item.id)}
                          >
                            <svg
                              className={`w-4 h-4 mr-1 transition-transform ${
                                isExpanded ? "rotate-180" : ""
                              }`}
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M19 9l-7 7-7-7"
                              />
                            </svg>
                            {isExpanded ? "Hide" : "Add"} Substitutes
                          </Button>
                        </div>
                      </div>
                    </div>

                    {/* Substitutes Section */}
                    {isExpanded && (
                      <div className="border-t border-ui-border-base bg-ui-bg-subtle">
                        <div className="p-4">
                          <div className="flex items-center gap-2 mb-3">
                            <svg
                              className="h-4 w-4 text-ui-fg-interactive"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"
                              />
                            </svg>
                            <Text
                              weight="plus"
                              size="small"
                              className="text-ui-fg-base"
                            >
                              Substitute Options
                            </Text>
                          </div>
                          {item.product_id ? (
                            <ProductVariantSubstitutes
                              productId={item.product_id}
                              excludeVariantSku={item.variant_sku}
                              quantities={substituteQuantities}
                              onQuantityChange={handleSubstituteQuantityChange}
                            />
                          ) : (
                            <Text size="small" className="text-ui-fg-muted">
                              Could not load substitutes: Missing Product ID.
                            </Text>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row justify-end gap-3 pt-4 border-t border-ui-border-base">
              <Button
                variant="secondary"
                onClick={onClose}
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleSubmitFulfillment}
                isLoading={
                  createOriginalFulfillmentMutation.isPending ||
                  createSubstituteOrderAndFulfillMutation.isPending
                }
                className="w-full sm:w-auto"
              >
                <svg
                  className="w-4 h-4 mr-2"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
                Create Fulfillment
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <Text size="large" weight="plus" className="text-ui-fg-base">
              Payment Processing
            </Text>
            <PaymentComponent order={order} />
          </div>
        )}
      </div>
    </div>
  );
};
