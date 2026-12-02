# Nghiên cứu nghiệp vụ Đơn hàng Shopify & Đề xuất kiến trúc cho Shoptify

> **Phạm vi & quy ước nguồn:** Báo cáo tổng hợp từ tài liệu chính thức của Shopify (`help.shopify.com` và `shopify.dev` Admin GraphQL / REST API). Mọi khẳng định nghiệp vụ Shopify đều gắn URL nguồn đã kiểm tra trực tiếp; các chi tiết chưa kiểm chứng trực tiếp từ trang đích sẽ ghi rõ **`chưa kiểm`**. Phần đánh giá và đề xuất kiến trúc đối chiếu trực tiếp với [models.js](file:///D:/victor/Shoptify/apps/api/src/models.js) và [app.js](file:///D:/victor/Shoptify/apps/api/src/app.js).

---

## 1. Vòng đời đơn hàng (Order Lifecycle)

Trong Shopify, một đơn hàng (`Order`) tách bạch **3 trục trạng thái độc lập**: trạng thái thanh toán (`displayFinancialStatus`), trạng thái giao hàng (`displayFulfillmentStatus`), và trạng thái mở/đóng/hủy (`closed`, `closedAt`, `cancelledAt`) — thay vì gộp chung vào một biến `status` duy nhất.
- Nguồn: [Order (GraphQL)](https://shopify.dev/docs/api/admin-graphql/latest/objects/Order), [Order status (Help Center)](https://help.shopify.com/en/manual/fulfillment/managing-orders/order-status).

### 1.1. Các trạng thái thanh toán (`OrderDisplayFinancialStatus`)

| Trạng thái | Ý nghĩa nghiệp vụ | Điều kiện chuyển sang trạng thái này & Ai/Khi nào chuyển |
|---|---|---|
| `PENDING` | Tiền đang xử lý hoặc chờ thu (COD, chuyển khoản thủ công, phương thức thanh toán trễ, payment terms "due later", hoặc đơn tạo trước khi bật xong Shopify Payments). Hàng đã giữ chỗ nhưng chưa chắc thu được tiền. | **Hệ thống/Checkout** đặt khi khách hoàn tất checkout với phương thức thanh toán thủ công/chậm ([Order status](https://help.shopify.com/en/manual/fulfillment/managing-orders/order-status)). |
| `AUTHORIZED` | Cổng thanh toán đã xác thực thẻ và giữ hạn mức (hold), nhưng tiền **chưa** về tài khoản merchant. Chỉ xuất hiện khi bật **manual capture**. | **Payment gateway** trả về khi khách đặt đơn ở chế độ manual capture ([Order status](https://help.shopify.com/en/manual/fulfillment/managing-orders/order-status), [Capturing payments](https://help.shopify.com/en/manual/fulfillment/managing-orders/payments/capturing-payments)). |
| `PARTIALLY_PAID` | Đã thu một phần tiền, nhỏ hơn tổng giá trị đơn. | **Merchant** (hoặc app qua `orderCapture`) thực hiện manual capture một số tiền nhỏ hơn tổng đơn ([Order status](https://help.shopify.com/en/manual/fulfillment/managing-orders/order-status), [orderCapture](https://shopify.dev/docs/api/admin-graphql/latest/mutations/orderCapture)). |
| `PAID` | Đã thu đủ toàn bộ giá trị đơn. | **Tự động** bởi cổng thanh toán khi bật automatic capture (`SALE`), hoặc **Merchant/App** thực hiện `orderCapture` đủ phần còn lại, hoặc **Merchant/App** bấm *Mark as paid* (`orderMarkAsPaid`) cho đơn `PENDING` ([Order status](https://help.shopify.com/en/manual/fulfillment/managing-orders/order-status), [orderMarkAsPaid](https://shopify.dev/docs/api/admin-graphql/latest/mutations/orderMarkAsPaid)). |
| `PARTIALLY_REFUNDED` | Đã hoàn một phần số tiền khách đã trả (nhỏ hơn tổng số tiền đã thu). | **Merchant/App** tạo `Refund` (`refundCreate` / `returnRefund`) với số tiền nhỏ hơn tổng đã thanh toán ([OrderDisplayFinancialStatus](https://shopify.dev/docs/api/admin-graphql/latest/enums/OrderDisplayFinancialStatus), [Refunding orders](https://help.shopify.com/en/manual/fulfillment/managing-orders/refunding-orders)). |
| `REFUNDED` | Đã hoàn trả toàn bộ số tiền khách đã thanh toán. | **Merchant/App** hoàn đủ phần tiền đã thu qua quy trình hoàn tiền hoặc hủy đơn có hoàn tiền ([Order status](https://help.shopify.com/en/manual/fulfillment/managing-orders/order-status), [Refunding orders](https://help.shopify.com/en/manual/fulfillment/managing-orders/refunding-orders)). |
| `VOIDED` | Lệnh giữ tiền (`AUTHORIZED`) đã bị hủy trước khi capture, giải phóng hold trên thẻ khách. Lưu ý: void không tự động hủy toàn bộ đơn (`Order`), đơn vẫn có thể mở. | **Merchant/App** hủy authorization (`transactionVoid`) hoặc hủy đơn khi tiền mới ở trạng thái `AUTHORIZED` chưa capture ([Order status](https://help.shopify.com/en/manual/fulfillment/managing-orders/order-status), [transactionVoid](https://shopify.dev/docs/api/admin-graphql/latest/mutations/transactionVoid)). |
| `EXPIRED` | Lệnh `AUTHORIZED` (hoặc phiên thanh toán pending) đã hết hạn trước khi được capture; không thể capture được nữa và hold tự nhả theo ngân hàng phát hành thẻ. | **Hệ thống/Gateway** tự chuyển khi quá cửa sổ authorization (Shopify Payments chuẩn là **7 ngày**, Shopify Plus có thể mở rộng đến **30 ngày**, cổng bên thứ 3 tùy quy định) ([OrderDisplayFinancialStatus](https://shopify.dev/docs/api/admin-graphql/latest/enums/OrderDisplayFinancialStatus), [Capturing payments](https://help.shopify.com/en/manual/fulfillment/managing-orders/payments/capturing-payments)). |

### 1.2. Các trạng thái giao hàng (`OrderDisplayFulfillmentStatus`)

| Trạng thái | Ý nghĩa nghiệp vụ | Điều kiện chuyển & Ai/Khi nào chuyển |
|---|---|---|
| `UNFULFILLED` | Chưa có sản phẩm nào trong đơn được giao/xử lý. Đây là trạng thái mặc định của đơn mới (trừ khi bật auto-fulfill). | **Hệ thống** gán khi đơn mới tạo ([Order status](https://help.shopify.com/en/manual/fulfillment/managing-orders/order-status), [OrderDisplayFulfillmentStatus](https://shopify.dev/docs/api/admin-graphql/latest/enums/OrderDisplayFulfillmentStatus)). |
| `PARTIALLY_FULFILLED` | Một phần số lượng/sản phẩm trong đơn đã được tạo `Fulfillment`, phần còn lại vẫn mở chưa giao. | **Merchant/App/3PL** thực hiện `fulfillmentCreate` với số lượng nhỏ hơn tổng số lượng cần giao của đơn ([OrderDisplayFulfillmentStatus](https://shopify.dev/docs/api/admin-graphql/latest/enums/OrderDisplayFulfillmentStatus), [Single fulfillment](https://help.shopify.com/en/manual/fulfillment/fulfilling-orders/single-fulfillment)). |
| `FULFILLED` | Toàn bộ sản phẩm cần giao trong đơn đã được giao/đánh dấu hoàn tất. | **Merchant/App/3PL** (hoặc tự động nếu bật auto-fulfill) hoàn tất `fulfillmentCreate` cho toàn bộ line item còn lại ([Order status](https://help.shopify.com/en/manual/fulfillment/managing-orders/order-status), [OrderDisplayFulfillmentStatus](https://shopify.dev/docs/api/admin-graphql/latest/enums/OrderDisplayFulfillmentStatus)). |
| `RESTOCKED` | Toàn bộ sản phẩm của đơn đã được nhập hoàn lại vào tồn kho. | **Merchant/App** hoàn kho khi hủy đơn chưa giao hoặc hoàn tất trả hàng/hoàn tiền kèm restock toàn bộ item ([OrderDisplayFulfillmentStatus](https://shopify.dev/docs/api/admin-graphql/latest/enums/OrderDisplayFulfillmentStatus), [Order status](https://help.shopify.com/en/manual/fulfillment/managing-orders/order-status)). |
| `IN_PROGRESS` | Tất cả item đã được gửi yêu cầu giao sang dịch vụ fulfillment (3PL) hoặc đang xử lý giao. | **Merchant/App/3PL** gửi request fulfillment trên `FulfillmentOrder` ([OrderDisplayFulfillmentStatus](https://shopify.dev/docs/api/admin-graphql/latest/enums/OrderDisplayFulfillmentStatus)). |
| `ON_HOLD` | Toàn bộ item chưa giao của đơn đang bị tạm giữ (hold). | **Merchant/App/Flow** gọi `fulfillmentOrderHold` (ví dụ chờ kiểm tra gian lận, xác minh địa chỉ) ([OrderDisplayFulfillmentStatus](https://shopify.dev/docs/api/admin-graphql/latest/enums/OrderDisplayFulfillmentStatus), [fulfillmentOrderHold](https://shopify.dev/docs/api/admin-graphql/latest/mutations/fulfillmentOrderHold)). |
| `SCHEDULED` | Toàn bộ item chưa giao được lên lịch giao vào thời điểm tương lai. | **Hệ thống/App** đặt lịch cho `FulfillmentOrder` (ví dụ pre-order/deferred) ([OrderDisplayFulfillmentStatus](https://shopify.dev/docs/api/admin-graphql/latest/enums/OrderDisplayFulfillmentStatus), [FulfillmentOrder](https://shopify.dev/docs/api/admin-graphql/latest/objects/FulfillmentOrder)). |
| `REQUEST_DECLINED` | Một số item bị dịch vụ fulfillment bên thứ 3 từ chối yêu cầu giao. | **3PL/Fulfillment Service** từ chối (`REJECTED`) request ([OrderDisplayFulfillmentStatus](https://shopify.dev/docs/api/admin-graphql/latest/enums/OrderDisplayFulfillmentStatus)). |
| `FULFILLMENT_NOT_REQUIRED` | Đơn không còn item nào cần giao (bổ sung từ API `2026-10`, ví dụ đơn đã hủy toàn bộ hoặc hoàn tiền hết trước khi giao). | **Hệ thống** tự tính từ API `2026-10` ([Changelog](https://shopify.dev/changelog/posts/orderdisplayfulfillmentstatus-now-returns-fulfillmentnotrequired), [OrderDisplayFulfillmentStatus](https://shopify.dev/docs/api/admin-graphql/latest/enums/OrderDisplayFulfillmentStatus)). |
| `OPEN`, `PENDING_FULFILLMENT` | Các giá trị cũ đã được thay thế lần lượt bởi `UNFULFILLED` và `IN_PROGRESS`. | Lịch sử API ([OrderDisplayFulfillmentStatus](https://shopify.dev/docs/api/admin-graphql/latest/enums/OrderDisplayFulfillmentStatus)). |

### 1.3. Trạng thái vòng đời tổng thể: Mở / Đóng (Lưu trữ) / Hủy

- **Open (`closed: false`, `cancelledAt: null`):** Đơn đang cần xử lý thanh toán hoặc giao hàng ([Order](https://shopify.dev/docs/api/admin-graphql/latest/objects/Order), [Order status](https://help.shopify.com/en/manual/fulfillment/managing-orders/order-status)).
- **Closed / Archived (`closed: true`, `closedAt != null`):** Đơn đã hoàn tất toàn bộ giao hàng/hủy và thanh toán/hoàn tiền; có thể đóng tự động theo cấu hình hoặc đóng/mở thủ công qua `orderClose` / `orderOpen`. **Đóng đơn có thể đảo ngược** ([orderClose](https://shopify.dev/docs/api/admin-graphql/latest/mutations/orderClose), [orderOpen](https://shopify.dev/docs/api/admin-graphql/latest/mutations/orderOpen)).
- **Cancelled (`cancelledAt != null`, `cancelReason`):** Hủy đơn qua Admin hoặc `orderCancel`. **Hủy đơn là trạng thái kết thúc không thể đảo ngược** — không thể dùng `orderOpen` để mở lại đơn đã hủy ([orderCancel](https://shopify.dev/docs/api/admin-graphql/latest/mutations/orderCancel), [orderOpen](https://shopify.dev/docs/api/admin-graphql/latest/mutations/orderOpen)).

### 1.4. Sơ đồ chuyển trạng thái tổng quát

```mermaid
stateDiagram-v2
    [*] --> Open_Pending: Đặt đơn COD / Manual / Terms
    [*] --> Open_Authorized: Đặt đơn Manual Capture
    [*] --> Open_Paid: Đặt đơn Auto Capture (SALE)

    Open_Pending --> Open_Paid: Merchant Mark as Paid (orderMarkAsPaid)
    Open_Authorized --> Open_Paid: Capture đủ (orderCapture)
    Open_Authorized --> Open_PartiallyPaid: Capture một phần
    Open_PartiallyPaid --> Open_Paid: Capture phần còn lại
    Open_Authorized --> Open_Voided: Void (transactionVoid)
    Open_Authorized --> Open_Expired: Quá hạn (7 ngày Shopify Payments)

    Open_Paid --> Open_PartiallyRefunded: Refund một phần (refundCreate)
    Open_Paid --> Closed_Refunded: Refund toàn bộ
    Open_PartiallyRefunded --> Closed_Refunded: Refund phần còn lại

    state "Trục Giao hàng (song song)" as Fulfill {
        [*] --> Unfulfilled
        Unfulfilled --> OnHold: fulfillmentOrderHold
        OnHold --> Unfulfilled: fulfillmentOrderReleaseHold
        Unfulfilled --> PartiallyFulfilled: fulfillmentCreate (một phần)
        PartiallyFulfilled --> Fulfilled: fulfillmentCreate (phần còn lại)
        Unfulfilled --> Fulfilled: fulfillmentCreate (toàn bộ)
        Unfulfilled --> Restocked: Hủy / Hoàn kho toàn bộ
    }

    Open_Paid --> Closed_Archived: Giao xong + Thanh toán xong (orderClose)
    Closed_Archived --> Open_Paid: Mở lại (orderOpen)
    Open_Pending --> Cancelled: orderCancel (không đảo ngược)
    Open_Authorized --> Cancelled: orderCancel + Void
    Open_Paid --> Cancelled: orderCancel (khi chưa fulfilled hết & không có return mở)
```

---

## 2. FulfillmentOrder, giao một phần, kho/địa điểm, mã vận đơn

### 2.1. `FulfillmentOrder` là gì?
Thay vì để `Order` gọi giao hàng trực tiếp, Shopify tách lớp **`FulfillmentOrder`**: mỗi `FulfillmentOrder` đại diện cho một nhóm line item thuộc cùng một đơn hàng dự kiến giao từ **một địa điểm (`Location`) cụ thể**. Một `Order` có thể có nhiều `FulfillmentOrder` nếu hàng nằm ở nhiều kho hoặc bị tách gói.
- Nguồn: [FulfillmentOrder](https://shopify.dev/docs/api/admin-graphql/latest/objects/FulfillmentOrder).

`FulfillmentOrder` quản lý 2 trạng thái riêng:
1. **`status` (`FulfillmentOrderStatus`)**: `OPEN` (sẵn sàng giao), `IN_PROGRESS` (đã bắt đầu/đang giao), `SCHEDULED` (hẹn lịch tương lai), `ON_HOLD` (tạm giữ, hỗ trợ nhiều hold độc lập theo `handle`), `INCOMPLETE` (không đủ điều kiện/tồn kho), `CLOSED` (đã giao xong hoặc đóng), `CANCELLED` (đã hủy).
   - Nguồn: [FulfillmentOrder](https://shopify.dev/docs/api/admin-graphql/latest/objects/FulfillmentOrder), [fulfillmentOrderHold](https://shopify.dev/docs/api/admin-graphql/latest/mutations/fulfillmentOrderHold).
2. **`requestStatus` (`FulfillmentOrderRequestStatus`)**: Theo dõi giao tiếp bất đồng bộ với kho/3PL bên thứ 3: `UNSUBMITTED` (kho tự quản lý), `SUBMITTED`, `ACCEPTED`, `REJECTED`, `CANCELLATION_REQUESTED`, `CANCELLATION_ACCEPTED`, `CANCELLATION_REJECTED`, `CLOSED`.
   - Nguồn: [FulfillmentOrder](https://shopify.dev/docs/api/admin-graphql/latest/objects/FulfillmentOrder).

### 2.2. Giao một phần (Partial Fulfillment) & Tách/Chuyển kho
- **Đa địa điểm (Multi-location routing):** Khi đơn chứa các sản phẩm tồn ở nhiều kho/cửa hàng khác nhau, Shopify phân bổ theo quy tắc định tuyến đơn và tồn kho tại từng địa điểm ([Locations & fulfillment](https://help.shopify.com/en/manual/inventory-and-locations/locations/fulfillment)).
- **Tạo giao hàng một phần:** Trong Admin (hoặc API `fulfillmentCreate`), merchant chọn đúng địa điểm xuất kho và nhập số lượng cần giao cho từng dòng hàng trong đợt này; phần còn lại giữ nguyên trạng thái chưa giao và `Order.displayFulfillmentStatus` chuyển thành `PARTIALLY_FULFILLED` ([Single fulfillment](https://help.shopify.com/en/manual/fulfillment/fulfilling-orders/single-fulfillment), [fulfillmentCreate](https://shopify.dev/docs/api/admin-graphql/latest/mutations/fulfillmentCreate)).
- **Tách và chuyển kho bằng API:**
  - `fulfillmentOrderSplit`: tách một số lượng/dòng hàng ra thành một `FulfillmentOrder` anh em mới (dùng khi tách lô giao trước/sau) ([fulfillmentOrderSplit](https://shopify.dev/docs/api/admin-graphql/latest/mutations/fulfillmentOrderSplit)).
  - `fulfillmentOrderMove`: chuyển một `FulfillmentOrder` (hoặc một phần item) sang địa điểm giao khác; có thể kiểm tra điểm đến hợp lệ qua `locationsForMove` ([fulfillmentOrderMove](https://shopify.dev/docs/api/admin-graphql/latest/objects/Mutation) — `chưa kiểm` URL đích riêng của `fulfillmentOrderMove`, URL tìm được trỏ về trang gốc `Mutation`, cần đối chiếu thêm nếu dùng API này).

### 2.3. Mã vận đơn (Tracking) & Thông báo theo từng kiện
- Mỗi lần tạo một `Fulfillment` (kể cả giao một phần), hệ thống gắn bộ thông tin vận đơn riêng gồm **số vận đơn (`number`)**, **đơn vị vận chuyển (`company`)**, và **URL tra cứu (`url`)** — tự động khi mua nhãn ship qua Shopify hoặc nhập tay/sửa sau nếu dùng hãng vận chuyển ngoài ([Order tracking](https://help.shopify.com/en/manual/fulfillment/setup/order-status-page/order-tracking), [fulfillmentCreate](https://shopify.dev/docs/api/admin-graphql/latest/mutations/fulfillmentCreate)).
- Mỗi lần giao một phần kèm mã vận đơn mới có thể gửi riêng một email *Shipping confirmation* cho kiện đó (`notifyCustomer`), giúp khách theo dõi từng gói độc lập ([Order tracking](https://help.shopify.com/en/manual/fulfillment/setup/order-status-page/order-tracking), [Single fulfillment](https://help.shopify.com/en/manual/fulfillment/fulfilling-orders/single-fulfillment)).

---

## 3. Hủy đơn, hoàn tiền (Refund), trả hàng (Return), đổi hàng (Exchange), hoàn kho (Restock)

### 3.1. Hủy đơn (Cancel Order)
- **Điều kiện:** Chỉ hủy được đơn chưa bị hủy trước đó; theo tài liệu `orderCancel`, đơn không được đang có pending payment authorization hoặc return đang hoạt động; ngoài ra đơn đã thanh toán và **đã giao hoàn toàn** không thể hủy trực tiếp mà phải đi qua quy trình **Return + Refund** ([Canceling orders](https://help.shopify.com/en/manual/fulfillment/managing-orders/canceling-orders), [orderCancel](https://shopify.dev/docs/api/admin-graphql/latest/mutations/orderCancel)).
- **Tham số & hành động khi hủy:** Chọn lý do hủy (`OrderCancelReason`: `CUSTOMER`, `FRAUD`, `INVENTORY`, `DECLINED`, `STAFF`), ghi chú nội bộ (`staffNote`), quyết định hoàn tiền (về phương thức gốc, store credit, hoặc để hoàn sau), quyết định có hoàn kho (`restock`) và có gửi email thông báo cho khách (`notifyCustomer`) hay không ([Canceling orders](https://help.shopify.com/en/manual/fulfillment/managing-orders/canceling-orders), [orderCancel](https://shopify.dev/docs/api/admin-graphql/latest/mutations/orderCancel)).

### 3.2. Hoàn tiền (Refund)
- **Chỉ áp dụng sau khi tiền đã capture** (nếu tiền mới chỉ `AUTHORIZED`, thao tác đúng là **Void**, không phải Refund) ([Refunding orders](https://help.shopify.com/en/manual/fulfillment/managing-orders/refunding-orders), [Capturing payments](https://help.shopify.com/en/manual/fulfillment/managing-orders/payments/capturing-payments)).
- **Cơ chế:** Có thể hoàn toàn phần hoặc một phần theo từng dòng hàng (`refundLineItems`), hoàn phí vận chuyển, điều chỉnh thuế; chọn hoàn về phương thức thanh toán gốc hoặc **store credit**; chọn có hoàn kho và gửi email cho khách hay không ([Refunding orders](https://help.shopify.com/en/manual/fulfillment/managing-orders/refunding-orders), [refundCreate](https://shopify.dev/docs/api/admin-graphql/latest/mutations/refundCreate)).
- **Dữ liệu `Refund`:** Lưu `totalRefundedSet` (gồm `shopMoney` và `presentmentMoney`), danh sách `refundLineItems`, và các `OrderTransaction` loại `REFUND` tương ứng ([Refund](https://shopify.dev/docs/api/admin-graphql/latest/objects/Refund)).
- **Giới hạn vận hành (Shopify Payments):** Thời hạn hoàn tiền tối đa là **120 ngày** kể từ ngày capture; một khi đã tạo lệnh hoàn tiền thì **không thể hủy hay đảo ngược**; Shopify xử lý trong tối đa 2 ngày làm việc và ngân hàng khách nhận sau tối đa 10 ngày làm việc ([Shopify Payments refunds](https://help.shopify.com/en/manual/payments/shopify-payments/payouts/refunds)).

### 3.3. Trả hàng (Return) & Đổi hàng (Exchange)
- **Quy trình Return:** Dùng cho hàng **đã giao** (`fulfillmentLineItemId`) cần khách gửi trả về kho. Khác với `refundCreate` (xử lý tiền ngay), `Return` tách riêng bước **logistics nhận hàng** khỏi bước **hoàn tiền**:
  - `returnRequest`: khách gửi yêu cầu tự phục vụ (self-serve return theo return rules) chờ merchant duyệt ([Return rules](https://help.shopify.com/en/manual/fulfillment/managing-orders/returns/return-rules), [returnRequest](https://shopify.dev/docs/api/admin-graphql/latest/mutations/returnRequest)).
  - `returnCreate`: mở trực tiếp đối tượng `Return` ghi nhận item trả và lý do (ví dụ `DEFECTIVE`) ([returnCreate](https://shopify.dev/docs/api/admin-graphql/latest/mutations/returnCreate), [Return](https://shopify.dev/docs/api/admin-graphql/latest/objects/Return)).
  - `returnRefund`: thực hiện hoàn tiền sau khi hàng trả về được kiểm tra/chấp nhận ([returnRefund](https://shopify.dev/docs/api/admin-graphql/latest/mutations/returnRefund)).
  - Hàng trả về kho vật lý được theo dõi trạng thái kiểm tra thông qua **Reverse Fulfillment Orders** (`ReverseFulfillmentOrderDisposition`) (`chưa kiểm` chi tiết từng giá trị enum của `ReverseFulfillmentOrderDisposition` vì chưa đọc trang object này).
- **Đổi hàng (Exchange):** Kiến trúc `ExchangeV2` cũ đã bị thay thế/deprecated; Shopify thống nhất đổi hàng trực tiếp trên đối tượng **`Return`** thông qua `returnLineItems` (hàng trả lại) đi kèm **`exchangeLineItems`** (hàng đổi gửi đi mới), tự động tính chênh lệch tiền thu thêm hoặc hoàn lại ([Returns](https://help.shopify.com/en/manual/fulfillment/managing-orders/returns), [Read exchanges](https://shopify.dev/docs/apps/build/orders-fulfillment/returns-apps/read-exchanges)).

### 3.4. Hoàn kho (Restock)
Khi gọi `refundCreate` (hoặc xử lý hoàn trả), từng dòng hàng khai báo `RefundLineItemRestockType` kèm `locationId` đích:
- `CANCEL`: Hoàn kho cho sản phẩm **chưa giao** bị hủy.
- `RETURN`: Hoàn kho cho sản phẩm **đã giao** được khách trả về.
- `NO_RESTOCK`: Hoàn tiền nhưng **không** cộng lại tồn kho (hàng hỏng, thất lạc, đền bù thiện chí).
- `LEGACY_RESTOCK`: Đã deprecated, không dùng cho refund mới.
- Nguồn: [RefundLineItemRestockType](https://shopify.dev/docs/api/admin-graphql/latest/enums/RefundLineItemRestockType).

---

## 4. Sửa đơn sau khi đặt, đơn nháp, ghi chú, tag, timeline sự kiện, lưu trữ

### 4.1. Sửa đơn sau khi đặt (Order Editing)
- **Điều kiện:** Chỉ sửa được các dòng hàng **chưa giao**; khi toàn bộ đơn đã fulfilled thì không thể sửa line item nguyên bản ([Editing orders](https://help.shopify.com/en/manual/fulfillment/managing-orders/editing-orders)). Ngoài ra không thể "đổi biến thể trực tiếp" trên 1 dòng cũ mà phải **xóa dòng cũ (`orderEditRemoveLineItem` / giảm qty về 0) và thêm biến thể mới (`orderEditAddVariant`)** (`chưa kiểm` trang chi tiết `orderEditRemoveLineItem` và `orderEditAddVariant` trên `shopify.dev`; thông tin đến từ hướng dẫn tổng quan và tóm tắt Help Center).
- **Quy trình 3 bước trên GraphQL (`CalculatedOrder`):**
  1. `orderEditBegin(id: OrderID)` $\rightarrow$ mở phiên sửa (`OrderEditSession` / `CalculatedOrder`).
  2. Gọi các mutation chỉnh sửa tạm trên `CalculatedOrder`: thêm biến thể (`orderEditAddVariant`), đổi số lượng (`orderEditSetQuantity`), thêm giảm giá dòng hàng (`orderEditAddLineItemDiscount`), xóa dòng (`orderEditRemoveLineItem`), sửa phí ship.
  3. `orderEditCommit` để áp dụng thay đổi thật vào `Order` (tính lại tổng tiền, phát sinh số tiền khách cần trả thêm hoặc hoàn lại, kèm tùy chọn `notifyCustomer` và `staffNote`), hoặc `orderEditLeave` để hủy bỏ nháp sửa.
  - Nguồn: [orderEditBegin](https://shopify.dev/docs/api/admin-graphql/latest/mutations/orderEditBegin), [orderEditCommit](https://shopify.dev/docs/api/admin-graphql/latest/mutations/orderEditCommit), [Editing orders](https://help.shopify.com/en/manual/fulfillment/managing-orders/editing-orders).

### 4.2. Đơn nháp (Draft Order)
- **Mục đích:** Merchant tự tạo đơn thay khách (bán qua điện thoại, chat, B2B, báo giá/invoice) trước khi khách thanh toán ([Create draft orders](https://help.shopify.com/en/manual/fulfillment/managing-orders/create-orders/create-draft), [DraftOrder](https://shopify.dev/docs/api/admin-graphql/latest/objects/DraftOrder)).
- **Khả năng & vòng đời:**
  - Hỗ trợ thêm sản phẩm từ catalog hoặc custom item (sản phẩm tự do), áp mã giảm giá, gán phí ship, gắn khách hàng, tag, note.
  - **Giữ kho có thời hạn:** Mặc định đơn nháp **không** trừ/giữ tồn kho; nếu cần giữ hàng, truyền `reserveInventoryUntil` (ISO-8601) trong `draftOrderCreate`/`draftOrderUpdate` — quá hạn hệ thống tự nhả tồn kho ([DraftOrder](https://shopify.dev/docs/api/admin-graphql/latest/objects/DraftOrder), [draftOrderUpdate](https://shopify.dev/docs/api/admin-graphql/latest/mutations/draftOrderUpdate)).
  - **Gửi hóa đơn:** `draftOrderInvoiceSend` gửi email chứa link checkout bảo mật để khách tự vào thanh toán ([draftOrderInvoiceSend](https://shopify.dev/docs/api/admin-graphql/latest/mutations/draftOrderInvoiceSend)).
  - **Chuyển thành đơn thật:** `draftOrderComplete` (khi khách trả qua link invoice hoặc merchant đánh dấu đã trả/pending) biến `DraftOrder` thành `Order` chính thức và lúc này mới trừ tồn kho vĩnh viễn ([draftOrderComplete](https://shopify.dev/docs/api/admin-graphql/latest/mutations/draftOrderComplete)).
  - **Tự động dọn dẹp:** Đơn nháp tạo từ **01/04/2025** trở đi sẽ bị tự động xóa sau **1 năm không hoạt động** (mọi lần chỉnh sửa đều reset đồng hồ) ([DraftOrder](https://shopify.dev/docs/api/admin-graphql/latest/objects/DraftOrder)).

### 4.3. Ghi chú, Tag, Timeline sự kiện, Lưu trữ
- **Ghi chú (`note`, `customAttributes`, `staffNote`):**
  - `Order.note`: Ghi chú chung gắn vào đơn (khách nhập ở giỏ hàng hoặc merchant nhập trong admin) ([Order](https://shopify.dev/docs/api/admin-graphql/latest/objects/Order)).
  - `Order.customAttributes`: Mảng cặp `{ key, value }` (tương ứng `note_attributes` trong REST) lưu metadata tùy biến như lời nhắn quà tặng, giờ nhận mong muốn ([Order](https://shopify.dev/docs/api/admin-graphql/latest/objects/Order)).
  - `staffNote`: Ghi chú nhân viên gắn riêng vào thao tác hủy đơn (`orderCancel`) hoặc sửa đơn (`orderEditCommit`) ([orderCancel](https://shopify.dev/docs/api/admin-graphql/latest/mutations/orderCancel), [orderEditCommit](https://shopify.dev/docs/api/admin-graphql/latest/mutations/orderEditCommit)).
- **Tag (`Order.tags`):** Mảng chuỗi (`[String!]!`) phục vụ phân loại, lọc danh sách đơn, cập nhật hàng loạt và kích hoạt tự động hóa ([Order](https://shopify.dev/docs/api/admin-graphql/latest/objects/Order), [Managing order details](https://help.shopify.com/en/manual/fulfillment/managing-orders/managing-order-details)).
- **Timeline sự kiện (`Order.events`):** Lịch sử nhật ký theo thời gian của đơn (`Event` interface gồm `BasicEvent` hệ thống như tạo đơn, thanh toán, gửi email, giao hàng và `CommentEvent` bình luận nội bộ của nhân viên có hỗ trợ @mention & đính kèm file). **Bình luận timeline hoàn toàn nội bộ, khách hàng không bao giờ nhìn thấy** ([Event](https://shopify.dev/docs/api/admin-graphql/latest/interfaces/Event), [Timeline](https://help.shopify.com/en/manual/shopify-admin/productivity-tools/timeline)).
- **Lưu trữ (Archive):** Khi đơn đã xong cả thanh toán và giao hàng, đơn được đánh dấu đóng/lưu trữ (`closed: true`, `closedAt`) để dọn khỏi danh sách "Open orders" mặc định; có thể đóng tự động hoặc thủ công qua `orderClose`, và mở lại bất kỳ lúc nào qua `orderOpen` ([Order status](https://help.shopify.com/en/manual/fulfillment/managing-orders/order-status), [orderClose](https://shopify.dev/docs/api/admin-graphql/latest/mutations/orderClose), [orderOpen](https://shopify.dev/docs/api/admin-graphql/latest/mutations/orderOpen)).

---

## 5. Giỏ bỏ dở, vận chuyển & vùng giao hàng, thuế, giao dịch thanh toán, rủi ro gian lận, email thông báo

### 5.1. Giỏ bỏ dở (Abandoned Checkout)
- **Khi nào ghi nhận:** Khách nhập email tại bước checkout và rời đi chưa thanh toán quá **10 phút** thì phiên checkout chuyển sang trạng thái abandoned ([Abandoned checkouts](https://help.shopify.com/en/manual/promoting-marketing/create-marketing/abandoned-checkouts)).
- **Dữ liệu (`AbandonedCheckout`):** Lưu `lineItems`, `customer`, `shippingAddress`, `billingAddress`, `totalPriceSet`, `createdAt`, `updatedAt`, và **`abandonedCheckoutUrl`** để khách bấm khôi phục giỏ đúng trạng thái cũ (yêu cầu quyền truy cập dữ liệu khách hàng bảo vệ khi đọc URL qua API) ([AbandonedCheckout](https://shopify.dev/docs/api/admin-graphql/latest/objects/AbandonedCheckout)).
- **Chống spam & gửi email nhắc:** Tự động lọc bớt bot/card-testing và tách checkout rủi ro cao bị chặn sang mục **Blocked**; cơ chế email nhắc truyền thống cho chọn độ trễ **1 giờ, 6 giờ, 10 giờ (mặc định), hoặc 24 giờ**, nay được mở rộng qua Shopify Messaging / Flow automations ([Abandoned checkouts](https://help.shopify.com/en/manual/promoting-marketing/create-marketing/abandoned-checkouts)).

### 5.2. Phí vận chuyển và vùng giao hàng (`ShippingZone` / `DeliveryProfile`)
- **Kiến trúc API:** REST có `ShippingZone` (chủ yếu đọc, hạn chế chỉnh sửa); GraphQL hiện đại tổ chức thành hệ phân cấp: **`DeliveryProfile`** (nhóm sản phẩm) $\rightarrow$ **`DeliveryProfileLocationGroup`** (nhóm kho xuất hàng) $\rightarrow$ **`DeliveryZone`** (vùng địa lý gồm quốc gia/tỉnh thành/mã bưu chính) $\rightarrow$ **`DeliveryMethodDefinition`** (các mức cước áp dụng trong vùng) ([ShippingZone REST](https://shopify.dev/docs/api/admin-rest/2026-01/resources/shippingzone), [DeliveryProfile](https://shopify.dev/docs/api/admin-graphql/latest/objects/DeliveryProfile)).
- **4 loại biểu phí trong một vùng giao hàng:**
  1. **Flat rate:** Phí cố định không phụ thuộc giá trị hay cân nặng.
  2. **Price-based rate:** Theo ngưỡng tổng tiền đơn (tính trên **subtotal sau giảm giá, trước thuế**; ví dụ đơn $\ge$ ngưỡng thì phí `0` để miễn phí ship).
  3. **Weight-based rate:** Theo tổng cân nặng (yêu cầu biến thể phải khai báo cân nặng).
  4. **Carrier / App-calculated rate:** Tính phí thời gian thực từ hãng vận chuyển (UPS, FedEx, DHL...) hoặc app theo cân nặng, kích thước, địa chỉ nhận.
  - Nguồn: [Setting up shipping rates](https://help.shopify.com/en/manual/fulfillment/setup/shipping-rates/setting-up-shipping-rates).

### 5.3. Thuế (`TaxLine`)
- **Cấu hình cấp đơn:** `Order.taxesIncluded` (giá hiển thị đã bao gồm thuế hay chưa, phổ biến ở EU/UK vs cộng thêm ở checkout), `Order.taxExempt` (miễn thuế B2B/tổ chức phi lợi nhuận), `Order.totalTaxSet` ([Order](https://shopify.dev/docs/api/admin-graphql/latest/objects/Order)).
- **Chi tiết thuế (`TaxLine`):** Gắn trên từng `LineItem`, `ShippingLine`, hoặc `AdditionalFee`, gồm `title` (VAT, State Tax...), `rate` / `ratePercentage`, `priceSet`, `channelLiable`. Trên `Order` phân biệt `taxLines` (thuế gốc lúc đặt) và `currentTaxLines` (thuế hiện tại sau khi sửa đơn/hoàn/trả) ([TaxLine](https://shopify.dev/docs/api/admin-graphql/latest/objects/TaxLine), [Order](https://shopify.dev/docs/api/admin-graphql/latest/objects/Order)).
- **Thuế phí vận chuyển:** Nếu đơn có nhiều sản phẩm chịu thuế suất khác nhau, Shopify tính thuế cho phí ship theo **trung bình gia quyền** dựa trên giá trị các mặt hàng trong giỏ ([Shipping tax](https://help.shopify.com/en/manual/taxes/shipping-tax)).

### 5.4. Giao dịch thanh toán (`OrderTransaction`)
- **Các loại giao dịch (`OrderTransactionKind`):** `AUTHORIZATION` (giữ tiền), `CAPTURE` (thu tiền đã giữ), `SALE` (authorize + capture gộp 1 bước), `VOID` (hủy authorization chưa capture), `REFUND` (hoàn tiền đã capture), cùng `EMV_AUTHORIZATION`, `CHANGE`, `SUGGESTED_REFUND` ([OrderTransaction](https://shopify.dev/docs/api/admin-graphql/latest/objects/OrderTransaction), [OrderCreateOrderTransactionInput](https://shopify.dev/docs/api/admin-graphql/latest/input-objects/OrderCreateOrderTransactionInput)).
- **Trạng thái giao dịch (`OrderTransactionStatus`):** `PENDING`, `SUCCESS`, `FAILURE`, `ERROR` ([OrderTransaction](https://shopify.dev/docs/api/admin-graphql/latest/objects/OrderTransaction)).
- **Manual vs Auto Capture:** Mặc định auto capture (`SALE`). Khi chuyển sang **Manual Capture**, merchant có thời gian kiểm tra đơn/rủi ro gian lận trước khi gọi `orderCapture` (hỗ trợ `finalCapture: true` để tự void phần giữ thừa nếu chỉ thu một phần) hoặc `transactionVoid`. Lưu ý hạn giữ tiền của Shopify Payments là **7 ngày** (Plus đến **30 ngày**) ([Capturing payments](https://help.shopify.com/en/manual/fulfillment/managing-orders/payments/capturing-payments), [orderCapture](https://shopify.dev/docs/api/admin-graphql/latest/mutations/orderCapture), [transactionVoid](https://shopify.dev/docs/api/admin-graphql/latest/mutations/transactionVoid)).

### 5.5. Đánh giá rủi ro gian lận (`OrderRiskAssessment`)
- **Cơ chế phân tích:** Shopify phân tích đơn thanh toán thẻ trực tuyến qua các tín hiệu như khớp **CVV**, **AVS** (địa chỉ thanh toán), **IP geolocation**, và **tần suất giao dịch (velocity)**; gán mức `HIGH`, `MEDIUM`, `LOW`, `NONE`, `PENDING` (`RiskAssessmentResult`) ([Fraud analysis](https://help.shopify.com/en/manual/fulfillment/managing-orders/protecting-orders/fraud-analysis), [OrderRiskAssessment](https://shopify.dev/docs/api/admin-graphql/latest/objects/OrderRiskAssessment)).
- **Cấu trúc GraphQL:** `OrderRiskSummary` tổng hợp `assessments` (mỗi assessment chứa tối đa **20 `RiskFact`** với `description` và `sentiment`: `POSITIVE` / `NEUTRAL` / `NEGATIVE`) để đưa ra khuyến nghị `OrderRiskRecommendationResult` (như `ACCEPT`, `INVESTIGATE`, `CANCEL`). App ngoài có thể đẩy đánh giá qua `orderRiskAssessmentCreate` ([OrderRiskAssessment](https://shopify.dev/docs/api/admin-graphql/latest/objects/OrderRiskAssessment), [OrderRiskSummary](https://shopify.dev/docs/api/admin-graphql/latest/objects/OrderRiskSummary), [orderRiskAssessmentCreate](https://shopify.dev/docs/api/admin-graphql/latest/mutations/orderRiskAssessmentCreate)).
- **Trách nhiệm chargeback:** Shopify không tự bồi thường tổn thất chargeback cho merchant nếu cố giao đơn cảnh báo High Risk ([Fraud analysis](https://help.shopify.com/en/manual/fulfillment/managing-orders/protecting-orders/fraud-analysis)).

### 5.6. Email thông báo cho khách (Customer Notifications)
- **Các email vòng đời đơn chính:**
  - *Order processing:* **Order confirmation** (gửi tự động ngay khi đặt đơn; các gói chuẩn không cho tắt hoàn toàn).
  - *Shipping:* **Shipping confirmation** (khi tạo fulfillment/có mã vận đơn, có thể bỏ chọn gửi lúc thao tác), **Out for delivery** (theo sự kiện carrier) — các email giao hàng khác như *Shipping update* / *Delivered* nằm trong nhóm này (`chưa kiểm` đầy đủ toàn bộ danh sách từng template phụ).
  - *Order exceptions:* **Order edited** (khi commit sửa đơn có chọn notify), **Order canceled** (khi hủy có chọn notify), **Order refund** (khi hoàn tiền có chọn notify).
  - *Draft & Cart recovery:* **Draft order invoice** (`draftOrderInvoiceSend`) và **Abandoned checkout** (nhắc giỏ bỏ dở).
  - Nguồn: [Customer notifications](https://help.shopify.com/en/manual/fulfillment/setup/notifications/customer-notifications), [Customizing templates](https://help.shopify.com/en/manual/fulfillment/setup/notifications/customizing-notification-template), [Abandoned checkouts](https://help.shopify.com/en/manual/promoting-marketing/create-marketing/abandoned-checkouts), [draftOrderInvoiceSend](https://shopify.dev/docs/api/admin-graphql/latest/mutations/draftOrderInvoiceSend).
- **Tùy biến:** Cho phép chỉnh logo, màu nhấn (accent color), sửa HTML/Liquid và gửi mail thử nghiệm (`Send test`) ([Customizing templates](https://help.shopify.com/en/manual/fulfillment/setup/notifications/customizing-notification-template)).

---

## 6. Đánh giá & Đề xuất cho Shoptify (`Node + Mongoose`, đa cửa hàng)

### 6.1. Hiện trạng Shoptify
Qua kiểm tra [models.js](file:///D:/victor/Shoptify/apps/api/src/models.js) và [app.js](file:///D:/victor/Shoptify/apps/api/src/app.js):
- Đã có mô hình đa cửa hàng cách ly qua `storeId` lấy từ JWT (`auth` middleware), bộ đếm `Store.nextOrderNumber`.
- `Order` hiện mới có: `items`, `number`, `subtotal`, `discountCode`, `discountTotal`, `total`, `status` (`default: 'pending'`), `financialStatus` (`pending`/`paid`/`refunded`), `fulfillmentStatus` (`unfulfilled`/`fulfilled`), `cancelledAt`, `customer: { name, email }`.
- Đã có trừ tồn kho nguyên tử khi tạo đơn (`POST /api/shop/:slug/orders`) kèm rollback khi lỗi và cộng lại tồn kho nguyên tử khi hủy (`POST /api/orders/:id/cancel` dùng điều kiện `cancelledAt: null`).
- **Chưa có:** `shippingTotal`/`taxTotal`/địa chỉ giao hàng, giao hàng một phần & mã vận đơn, `Refund` & hoàn kho chọn lọc, `DraftOrder`, sửa đơn, `note`/`tags`/timeline sự kiện, lưu trữ `closedAt`, `AbandonedCheckout`, `ShippingZone`, `OrderTransaction`, email thông báo.

### 6.2. Bảng quyết định: MVP / Bản sau / Bỏ

| Hạng mục | Phân loại | Lý do cho Shoptify (đa cửa hàng Node/Mongoose) |
|---|---|---|
| **1.1 Thanh toán chuẩn (`pending`, `paid`, `partially_refunded`, `refunded`, `voided`)** | **MVP** (`pending`, `paid`, `partially_refunded`, `refunded`) + **Bản sau** (`authorized`, `partially_paid`, `voided`, `expired`) | MVP cần hỗ trợ thanh toán thủ công/COD (`pending` $\rightarrow$ `paid`) và hoàn tiền (`partially_refunded`/`refunded`). Các trạng thái `authorized`/`voided`/`expired` chỉ cần khi tích hợp cổng thẻ thật (Stripe manual capture ở giai đoạn sau theo lộ trình). |
| **1.2 Giao hàng (`unfulfilled`, `partially_fulfilled`, `fulfilled`, `restocked`)** | **MVP** (`unfulfilled`, `partially_fulfilled`, `fulfilled`, `restocked`) | Cốt lõi để chủ shop giao đơn nhiều đợt hoặc hoàn kho khi hủy/trả. |
| **1.2 Giao hàng 3PL (`in_progress`, `on_hold`, `scheduled`, `request_declined`)** | **Bản sau** (hoặc **Bỏ** nếu không kết nối 3PL) | Shoptify chưa có tích hợp 3PL/webhook fulfillment service; chỉ nên thêm `on_hold` khi cần giữ đơn nghi ngờ. |
| **1.3 Đóng / Lưu trữ (`closedAt`) & Hủy (`cancelledAt`)** | **MVP** | `cancelledAt` đã có, chỉ cần thêm `cancelReason`, `closedAt` và API đóng/mở (`close`/`open`) để lọc danh sách đơn cần xử lý. |
| **2. FulfillmentOrder & Đa kho (`Location`)** | **Bản sau** (dùng `Fulfillment` nhúng/collection đơn giản ở **MVP**) | Với shop nhỏ MVP chỉ có 1 kho mặc định trong `Product.variants.inventoryQty`. Tách `FulfillmentOrder` + đa `Location` gây phức tạp UI/tồn kho không cần thiết ở MVP. |
| **2.3 Giao một phần & Mã vận đơn (`tracking`)** | **MVP** | Chủ shop Việt Nam/quốc tế bắt buộc cần nhập mã vận đơn (GHTK, GHN, ViettelPost, UPS...) và có thể tách giao khi thiếu 1 món. |
| **3.1 Hủy đơn có điều kiện & không đảo ngược** | **MVP** | Cần siết chặt `POST /orders/:id/cancel`: không cho hủy khi đã `fulfilled`, chọn `restock` hay không, ghi `cancelReason` & `staffNote`. |
| **3.2 Hoàn tiền (`Refund`) & Hoàn kho chọn lọc** | **MVP** | Cần lưu lịch sử từng lần hoàn tiền (số tiền, lý do, item hoàn, có hoàn kho hay không) và cập nhật `partially_refunded`/`refunded` thay vì sửa tay `financialStatus`. |
| **3.3 Trả hàng (`Return`) & Đổi hàng (`Exchange`)** | **Bản sau** | Quy trình RFO + kiểm hàng + đổi hàng khá nặng; MVP xử lý bằng Refund + tạo đơn mới (hoặc Draft Order). |
| **4.1 Sửa đơn sau khi đặt (`Order Editing`)** | **MVP (bản gọn)** / **Bản sau (CalculatedOrder session)** | Ở MVP cho sửa trực tiếp đơn **chưa giao và chưa thanh toán (hoặc điều chỉnh chênh lệch đơn giản)** kèm điều chỉnh tồn kho nguyên tử; chưa cần session `CalculatedOrder` phức tạp như Shopify. |
| **4.2 Đơn nháp (`DraftOrder`)** | **MVP** | Rất hữu ích cho chủ shop tạo đơn qua chat/Zalo/Facebook/điện thoại rồi gửi link thanh toán hoặc chốt thành đơn chính thức. |
| **4.3 Ghi chú, Tag, Timeline sự kiện, Lưu trữ** | **MVP** | Chi phí code rất thấp (mảng/collection nhỏ gắn `storeId` + `orderId`), tăng trải nghiệm vận hành rõ rệt. |
| **5.1 Giỏ bỏ dở (`AbandonedCheckout`)** | **MVP (lưu DB + danh sách)** / **Bản sau (auto-email cron)** | Lưu checkout nháp khi khách nhập email + địa chỉ ở storefront rất dễ và có giá trị chuyển đổi cao; tự động gửi mail hẹn giờ để sau khi có mailer/worker. |
| **5.2 Phí vận chuyển & Vùng giao hàng (`ShippingZone`)** | **MVP (Flat + Price-based theo vùng quốc gia/tỉnh)** / **Bản sau (Weight + Carrier API)** | Cần tính tổng đơn đúng (`subtotal - discount + shipping + tax`) thay vì free ship mặc định. Weight/Carrier API để bản sau. |
| **5.3 Thuế (`TaxLine`)** | **MVP (cấu hình % thuế đơn giản cấp Store + `taxesIncluded`)** / **Bản sau (thuế đa vùng phức tạp)** | MVP chỉ cần 1 mức thuế suất cấu hình theo Store (VAT 8%/10% hoặc 0%) và snapshot `taxLines` trên đơn. |
| **5.4 Giao dịch thanh toán (`OrderTransaction`)** | **MVP (mô hình tối giản ghi nhận `manual`/`cod`)** + **Bản sau (Stripe authorize/capture/void)** | Chuẩn hóa bảng `OrderTransaction` ngay từ MVP giúp sau này cắm Stripe (`sale`/`authorize`/`capture`/`void`/`refund`) không phải đập đi viết lại `Order`. |
| **5.5 Đánh giá rủi ro gian lận (`OrderRiskAssessment`)** | **Bỏ (MVP)** $\rightarrow$ **Bản sau (khi dùng Stripe Radar)** | Shoptify chưa tự xử lý thẻ tín dụng trực tiếp; khi cắm Stripe nên đọc risk level từ Stripe Radar thay vì tự xây engine AVS/IP. |
| **5.6 Email thông báo cho khách** | **MVP (gửi cơ bản qua SMTP/Resend hoặc log event khi test)** | Cần có interface gửi thông báo (Order confirmation, Shipping confirmation, Refund/Cancel) có thể mock trong test và cấu hình SMTP ở `.env`. |

### 6.3. Đề xuất Schema Mongoose (bám sát style `apps/api/src/models.js`)

Mọi schema đều kế thừa `tenant = { storeId: { type: Schema.Types.ObjectId, ref: 'Store', required: true, index: true } }` để đảm bảo cách ly dữ liệu theo cửa hàng.

#### A. Mở rộng `Store` & `Order` (trong `models.js`)
```js
// Bổ sung vào Store:
// currency: { type: String, default: 'VND' }
// taxConfig: { rate: { type: Number, default: 0 }, included: { type: Boolean, default: true }, title: { type: String, default: 'VAT' } }

const OrderSchema = new Schema({
  ...tenant,
  number: Number,
  items: [{
    productId: Schema.Types.ObjectId,
    variantId: Schema.Types.ObjectId,
    variantTitle: String,
    title: String,
    price: Number,
    qty: Number,
    fulfilledQty: { type: Number, default: 0 }, // theo dõi giao một phần
    refundedQty: { type: Number, default: 0 },  // theo dõi hoàn một phần
  }],
  customer: { customerId: Schema.Types.ObjectId, name: String, email: String, phone: String },
  shippingAddress: { name: String, phone: String, line1: String, city: String, province: String, country: String, postalCode: String },
  shippingLine: { title: String, price: { type: Number, default: 0 }, zoneId: Schema.Types.ObjectId },
  taxLines: [{ title: String, rate: Number, amount: Number }],
  taxesIncluded: { type: Boolean, default: true },
  subtotal: Number,
  discountCode: String,
  discountTotal: { type: Number, default: 0 },
  shippingTotal: { type: Number, default: 0 },
  taxTotal: { type: Number, default: 0 },
  total: Number,
  totalPaid: { type: Number, default: 0 },
  totalRefunded: { type: Number, default: 0 },
  financialStatus: { type: String, enum: ['pending', 'authorized', 'partially_paid', 'paid', 'partially_refunded', 'refunded', 'voided', 'expired'], default: 'pending' },
  fulfillmentStatus: { type: String, enum: ['unfulfilled', 'partially_fulfilled', 'fulfilled', 'restocked'], default: 'unfulfilled' },
  note: String,
  customAttributes: [{ key: String, value: String }],
  tags: [{ type: String, index: true }],
  closedAt: Date,
  cancelledAt: Date,
  cancelReason: String,
}, { timestamps: true }).index({ storeId: 1, number: 1 }, { unique: true });
```

#### B. Các model mới đề xuất cho MVP
```js
// 1. Giao hàng & mã vận đơn (1 Order có nhiều Fulfillment khi giao một phần)
export const Fulfillment = model('Fulfillment', new Schema({
  ...tenant,
  orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  items: [{ orderItemId: Schema.Types.ObjectId, productId: Schema.Types.ObjectId, variantId: Schema.Types.ObjectId, title: String, qty: Number }],
  trackingCompany: String,
  trackingNumber: String,
  trackingUrl: String,
  status: { type: String, enum: ['success', 'cancelled'], default: 'success' },
}, { timestamps: true }));

// 2. Hoàn tiền & Hoàn kho
export const Refund = model('Refund', new Schema({
  ...tenant,
  orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  note: String,
  items: [{ orderItemId: Schema.Types.ObjectId, productId: Schema.Types.ObjectId, variantId: Schema.Types.ObjectId, qty: Number, amount: Number, restockType: { type: String, enum: ['cancel', 'return', 'no_restock'] } }],
  shippingAmount: { type: Number, default: 0 },
  totalAmount: { type: Number, required: true },
}, { timestamps: true }));

// 3. Giao dịch thanh toán (chuẩn bị sẵn cho Stripe authorize/capture/refund)
export const OrderTransaction = model('OrderTransaction', new Schema({
  ...tenant,
  orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  kind: { type: String, enum: ['authorization', 'capture', 'sale', 'void', 'refund'], required: true },
  status: { type: String, enum: ['pending', 'success', 'failure', 'error'], default: 'success' },
  gateway: { type: String, default: 'manual' }, // 'manual' | 'cod' | 'stripe'
  amount: { type: Number, required: true },
  externalId: String,
}, { timestamps: true }));

// 4. Timeline sự kiện & bình luận nội bộ
export const OrderEvent = model('OrderEvent', new Schema({
  ...tenant,
  orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  type: { type: String, enum: ['system', 'comment'], default: 'system' },
  action: String, // 'order_created' | 'paid' | 'fulfilled' | 'refunded' | 'cancelled' | 'edited' | 'closed' | 'reopened'
  message: String,
  author: String,
}, { timestamps: true }));

// 5. Đơn nháp
export const DraftOrder = model('DraftOrder', new Schema({
  ...tenant,
  customer: { customerId: Schema.Types.ObjectId, name: String, email: String, phone: String },
  shippingAddress: { name: String, phone: String, line1: String, city: String, province: String, country: String },
  items: [{ productId: Schema.Types.ObjectId, variantId: Schema.Types.ObjectId, title: String, variantTitle: String, price: Number, qty: Number }],
  discountCode: String,
  discountTotal: { type: Number, default: 0 },
  shippingTotal: { type: Number, default: 0 },
  taxTotal: { type: Number, default: 0 },
  total: Number,
  note: String,
  tags: [String],
  status: { type: String, enum: ['open', 'invoice_sent', 'completed'], default: 'open' },
  orderId: { type: Schema.Types.ObjectId, ref: 'Order' },
  invoiceToken: String,
}, { timestamps: true }));

// 6. Vùng & phí vận chuyển (mô hình gọn thay thế ShippingZone/DeliveryProfile)
export const ShippingZone = model('ShippingZone', new Schema({
  ...tenant,
  name: String,
  countries: [String], // ['VN', '*']
  provinces: [String],
  rates: [{
    name: String,
    type: { type: String, enum: ['flat', 'price_based'], default: 'flat' },
    price: Number,
    minOrderSubtotal: { type: Number, default: 0 },
    maxOrderSubtotal: Number,
  }],
}, { timestamps: true }));

// 7. Giỏ bỏ dở
export const AbandonedCheckout = model('AbandonedCheckout', new Schema({
  ...tenant,
  token: { type: String, required: true },
  email: String,
  customerName: String,
  items: [{ productId: Schema.Types.ObjectId, variantId: Schema.Types.ObjectId, title: String, price: Number, qty: Number }],
  shippingAddress: Schema.Types.Mixed,
  subtotal: Number,
  recoveredOrderId: { type: Schema.Types.ObjectId, ref: 'Order' },
  recoveryEmailSentAt: Date,
}, { timestamps: true }).index({ storeId: 1, token: 1 }, { unique: true }));
```

*(Ghi chú: Các model `Return` với `exchangeLineItems`, `Location` đa kho, `OrderRiskAssessment` để ở Bản sau).*

### 6.4. Đề xuất Endpoints (REST API đồng bộ `apps/api/src/app.js`)

**Admin (yêu cầu `auth`, lấy `req.storeId` từ JWT):**
- `GET /api/orders?financialStatus=&fulfillmentStatus=&closed=&tag=&q=` — lọc đơn mở/đóng/hủy/tag/trạng thái.
- `POST /api/orders/:id/mark-paid` — ghi nhận `OrderTransaction(kind: 'sale', gateway: 'manual')`, chuyển `financialStatus: 'paid'`, ghi `OrderEvent`.
- `POST /api/orders/:id/fulfillments` — giao một phần hoặc toàn bộ (`items: [{ orderItemId, qty }]`, `trackingCompany`, `trackingNumber`, `trackingUrl`, `notifyCustomer`); tự tính `partially_fulfilled`/`fulfilled`; tự đóng (`closedAt`) nếu đã `paid` + `fulfilled`.
- `POST /api/orders/:id/refunds` — hoàn tiền + hoàn kho chọn lọc (`items: [{ orderItemId, qty, restockType }]`, `shippingAmount`, `note`, `notifyCustomer`); ghi `Refund` + `OrderTransaction(kind: 'refund')`, cập nhật `partially_refunded`/`refunded` (hoặc `restocked`).
- `POST /api/orders/:id/cancel` — nâng cấp endpoint hiện tại: nhận `{ reason, staffNote, restock, refund, notifyCustomer }`, chặn nếu đã `fulfilled` toàn bộ, atomic `cancelledAt: null`.
- `PATCH /api/orders/:id` — sửa `items` (chỉ khi chưa `fulfilled` item đó và chưa hủy, cập nhật tồn kho chênh lệch), `note`, `tags`, `shippingAddress`.
- `POST /api/orders/:id/close` & `POST /api/orders/:id/open` — lưu trữ / mở lại đơn (`closedAt`).
- `GET /api/orders/:id/events` & `POST /api/orders/:id/comments` — xem timeline và thêm bình luận nội bộ.
- `CRUD /api/draft-orders` + `POST /api/draft-orders/:id/send-invoice` + `POST /api/draft-orders/:id/complete` — tạo, gửi link hóa đơn, chuyển thành `Order` thật (trừ kho nguyên tử).
- `CRUD /api/shipping-zones` — cấu hình vùng & biểu phí ship.
- `GET /api/abandoned-checkouts` — xem danh sách checkout bỏ dở chưa chuyển thành đơn.

**Storefront (`GET/POST /api/shop/:slug/...`):**
- `POST /api/shop/:slug/shipping-rates` — tính danh sách mức phí vận chuyển hợp lệ theo địa chỉ & subtotal sau giảm giá.
- `POST /api/shop/:slug/checkouts` & `GET /api/shop/:slug/checkouts/:token` — lưu/khôi phục `AbandonedCheckout` ngay khi khách nhập email; khi `POST /api/shop/:slug/orders` thành công thì đánh dấu `recoveredOrderId`.
- `GET /api/shop/:slug/draft-orders/:invoiceToken` & `POST /api/shop/:slug/draft-orders/:invoiceToken/complete` — khách xem và thanh toán hóa đơn từ đơn nháp.

---

## 7. 10 việc ưu tiên cho MVP (theo thứ tự thực hiện TDD)

1. **Chuẩn hóa State Machine & Schema `Order` cốt lõi:** Tách bỏ `Order.status` mơ hồ, dùng chuẩn `financialStatus`, `fulfillmentStatus`, `closedAt`, `cancelledAt`, `cancelReason`, `totalPaid`, `totalRefunded`, `shippingTotal`, `taxTotal`, `note`, `tags`; bổ sung index `{ storeId: 1, number: 1 }` duy nhất.
2. **Bảng `OrderEvent` (Timeline) & `Order.comments`:** Ghi nhật ký tự động cho mọi chuyển đổi trạng thái (tạo, trả tiền, giao, hoàn, hủy, sửa, đóng/mở) và API thêm comment nội bộ để dễ debug và audit.
3. **Giao hàng một phần & Mã vận đơn (`Fulfillment`):** Thêm `POST /api/orders/:id/fulfillments` với `fulfilledQty` trên từng item (cập nhật nguyên tử không vượt quá `qty`), lưu `trackingNumber`/`trackingCompany`/`trackingUrl`, tự động chuyển `partially_fulfilled` $\rightarrow$ `fulfilled`.
4. **Hoàn tiền & Hoàn kho chọn lọc (`Refund` + `OrderTransaction`):** Triển khai `POST /api/orders/:id/refunds` kiểm tra số tiền hoàn không vượt `totalPaid - totalRefunded`, hỗ trợ `restockType` (`cancel`, `return`, `no_restock`), cập nhật `partially_refunded`/`refunded` và `restocked`.
5. **Siết chặt quy trình Hủy đơn (`POST /api/orders/:id/cancel`):** Chặn hủy khi đã `fulfilled`, giữ khóa nguyên tử `cancelledAt: null`, cho phép chọn hoàn kho và tự tạo `Refund` nếu đơn đã trả tiền, ghi `cancelReason` và `OrderEvent`.
6. **Thanh toán thủ công (`mark-paid`) & Lưu trữ (`close`/`open`):** Tách `PUT /api/orders/:id` (hiện cho sửa trực tiếp `financialStatus`/`fulfillmentStatus` tùy tiện) thành các action có kiểm soát điều kiện (`mark-paid`, `close`, `open`) và bộ lọc danh sách đơn ở Admin (`GET /api/orders`).
7. **Phí vận chuyển theo vùng (`ShippingZone`) & Thuế (`TaxLine`):** Cho phép chủ shop cài đặt vùng giao hàng (Flat + Price-based trên subtotal sau giảm giá) và thuế suất mặc định trên `Store`; tích hợp tính toán vào `POST /api/shop/:slug/orders` (không tin giá/ship từ client).
8. **Sửa đơn chưa giao (`PATCH /api/orders/:id`):** Cho phép sửa địa chỉ nhận, `note`, `tags`, và điều chỉnh số lượng/item cho các item chưa `fulfilled` (cộng/trừ chênh lệch tồn kho nguyên tử và tính lại `subtotal`/`total`).
9. **Đơn nháp (`DraftOrder`):** CRUD đơn nháp trong Admin, sinh link `invoiceToken` để khách thanh toán ở storefront hoặc bấm hoàn tất để tạo `Order` thật kèm trừ tồn kho nguyên tử.
10. **Giỏ bỏ dở (`AbandonedCheckout`) & Lớp gửi Email thông báo:** Lưu bản nháp checkout khi khách nhập email ở storefront (đánh dấu `recoveredOrderId` khi đặt thành công) + tạo service `notifyCustomer(event, order)` (template Order confirmation, Shipping confirmation, Refund/Cancel; mặc định log/mock trong test và chạy SMTP khi có biến môi trường).
