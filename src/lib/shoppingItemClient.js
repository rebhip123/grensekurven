// Keep the existing list queues and read interface; all item writes go through
// the authenticated server endpoint instead of the raw entity SDK.
export function shoppingEntities(client){
  const invoke=async (action,id,fields)=>{
    const response=await client.functions.invoke("writeShoppingItem",{action,id,fields});
    if(response?.data?.error)throw new Error(response.data.error);
    if(!response?.data||!("item" in response.data))throw new Error("Ugyldig lagringssvar");
    return response.data.item;
  };
  return {
    ShoppingLists:client.entities.ShoppingLists,
    ShoppingListItems:{
      filter:(...args)=>client.entities.ShoppingListItems.filter(...args),
      create:fields=>invoke("create",null,fields),
      update:(id,fields)=>invoke("update",id,fields),
      delete:id=>invoke("delete",id,null),
    },
  };
}
