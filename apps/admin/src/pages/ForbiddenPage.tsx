import { useNavigate } from "react-router";
import { Card, EmptyState } from "@shoptify/ui";

export interface ForbiddenPageProps {
  message?: string;
}

export function ForbiddenPage({ message }: ForbiddenPageProps) {
  const navigate = useNavigate();

  return (
    <Card>
      <EmptyState
        title="Bạn không có quyền"
        body={
          message ||
          "Tài khoản của bạn hiện chưa được cấp quyền truy cập mục này. Vui lòng liên hệ quản trị viên hoặc chủ cửa hàng."
        }
        action={{
          label: "Về trang chủ",
          onClick: () => navigate("/", { replace: true }),
        }}
      />
    </Card>
  );
}
