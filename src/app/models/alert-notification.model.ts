export interface AlertNotification {
  id: number;
  title: string;
  message: string;
  timeString: string;
  icon: string;
  colorClass: string;
  isRead?: boolean;
  routeLink: string | string[];
  queryParams?: any;
}
