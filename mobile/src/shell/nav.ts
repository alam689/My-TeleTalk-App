import { useNavigation } from '@react-navigation/native'

export interface Nav {
  navigate: (screen: string, params?: object) => void
  replace: (screen: string, params?: object) => void
  popTo: (screen: string, params?: object) => void
  goBack: () => void
  setOptions: (options: { title?: string }) => void
}

export const useNav = () => useNavigation() as unknown as Nav

export interface RouteProps<P> {
  route: { params: P }
}
