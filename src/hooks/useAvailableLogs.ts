import { useContext } from "react";
import { useQuery } from "react-query";
import { OptOutError } from "../errors/OptOutError";
import { getUserId, isUserId } from "../services/isUserId";
import { store } from "../store";

export type AvailableLogs = Array<{ month: string, year: string }>;

export function useAvailableLogs(channel: string | null, username: string | null): [AvailableLogs, Error | undefined] {
    const { state, setState } = useContext(store);

    // @ts-ignore I don't understand this error :)
    const { data } = useQuery<[AvailableLogs, Error | undefined]>(["availableLogs", { channel: channel, username: username }], () => {
        if (!channel || !username) {
            return Promise.resolve([[], undefined]);
        }

        const channelIsId = isUserId(channel);
        const usernameIsId = isUserId(username);

        const queryUrl = new URL(`${state.apiBaseUrl}/list`);
        queryUrl.searchParams.append(`channel${channelIsId ? "id" : ""}`, channelIsId ? getUserId(channel) : channel);
        queryUrl.searchParams.append(`user${usernameIsId ? "id" : ""}`, usernameIsId ? getUserId(username) : username);

        return fetch(queryUrl.toString(), { cache: "no-store" }).then((response) => {
            if (response.ok) {
                return response;
            }

            if (response.status === 403) {
                throw new OptOutError();
            }

            setState({ ...state, error: true });
            throw Error(response.statusText);
        }).then(response => response.json())
            .then((data: { availableLogs: AvailableLogs }) => [data.availableLogs, undefined])
            .catch((err) => {
                return [[], err];
            });        
    }, { cacheTime: 0, refetchOnWindowFocus: true });

    return data as [AvailableLogs, Error | undefined] | undefined ?? [[], undefined];
}