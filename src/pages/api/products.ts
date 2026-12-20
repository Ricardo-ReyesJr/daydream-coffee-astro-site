import type {APIRoute} from "astro";
import {products} from "../../data/products";

export const prerender = false;

export const GET: APIRoute = ()=> {
    return new Response(JSON.stringify(products), {
        headers: {"Content-Type": "application/json"}
    });
};