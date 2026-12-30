
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useAddItemMasterMutation, useDeleteItemMasterMutation, useGetItemMasterByIdQuery, useGetItemMasterQuery, useUpdateItemMasterMutation, useLazyGetNextItemCodeQuery } from "../../redux/uniformService/ItemMasterService";
import secureLocalStorage from "react-secure-storage";
import Swal from "sweetalert2";
import useInvalidateTags from '../../CustomHooks/useInvalidateTags';
import { Check, Power, Plus } from "lucide-react";
import { DropdownInput, PriceInputWithTax, ReusableTable, TextInputNew1, ToggleButton, MultiSelectDropdownNew, childRecordCount, DropdownInputNew, childRecordCountTotal } from "../../Inputs";
import Modal from "../../UiComponents/Modal";
import { ItemTypes, statusDropdown, saleTypeList } from "../../Utils/DropdownData";
import { dropDownListObject, multiSelectOption } from "../../Utils/contructObject";
import { useGetStyleMasterQuery } from "../../redux/uniformService/StyleMasterService";
import { useGetSizeMasterQuery } from "../../redux/uniformService/SizeMasterService";
import { useGetHsnMasterQuery } from "../../redux/services/HsnMasterServices";
import { useGetColorMasterQuery } from "../../redux/uniformService/ColorMasterService";
import { capitalizeFirstLetter, findFromList, isGridDatasValid, resolveBarcodeGenerationMethod } from "../../Utils/helper";
import { useGetSectionMasterQuery } from "../../redux/uniformService/SectionMasterService";
import { useGetLocationMasterQuery } from "../../redux/uniformService/LocationMasterServices";
import { useGetItemControlPanelMasterQuery } from "../../redux/uniformService/ItemControlPanelService";
import { useGetItemCategoryQuery } from "../../redux/uniformService/ItemCategoryMasterService";
import QuickAddSizeModal from "./QuickAddSizeModal";
import QuickAddColorModal from "./QuickAddColorModal";
import HsnMaster from "../../Basic/components/HsnMaster";
import ItemCategroyMaster from "../ItemCategroyMaster";
import SectionMaster from "../SectionMaster";
import LocationStockEditor, { createEmptyLocationThreshold, getConfiguredLocationAlertCount, validateLocationThresholdRows } from "./LocationStockEditor";
import { coerceLegacyBarcode } from "./ItemBarcodeEditor";
import { shouldDisableLinkedRecordField } from "./legacyEditPermissions";
import { useGetSubCategoryQuery } from "../../redux/uniformService/SubCategoryMasterService";
import { useFormKeyboardNavigation } from "../../CustomHooks/useFormKeyboardNavigation";
import { SubCategoryMaster } from "..";
import MasterPageLayout from "../../Basic/components/MasterPageLayout";
import { toast } from "react-toastify";
import ItemBarcodePrintModal from "./ItemBarcodePrintModal";
import { Reports } from "./ItemMasterReport";
import { useGetRoleByIdQuery } from "../../redux/services/RolesMasterService";



const createStandardPriceRow = () => ({
  sizeId: null,
  colorId: null,
  offerPrice: "",
  salesPrice: "",
  sku: "",
  ItemBarcodes: [{ barcode: "", barcodeType: "REGULAR", active: true }],
  MinimumStockQty: [createEmptyLocationThreshold()],
});

function sanitizePriceRowsForSave(priceRows = []) {
  return priceRows.map((row) => ({
    ...row,
    MinimumStockQty: validateLocationThresholdRows(row?.MinimumStockQty || []).cleanedRows,
  }));
}

export default function Form({ onSuccess, onClose, editId, deleteId, deleteLabel } = {}) {
  const [form, setForm] = useState(onSuccess ? true : false);

  const [readOnly, setReadOnly] = useState(false);
  const [id, setId] = useState(editId || deleteId || "");
  const [name, setName] = useState("");
  const [styleId, setStyleId] = useState("");
  const [sizeId, setSizeId] = useState("");

  const [active, setActive] = useState(false);
  const [aliasName, setAliasName] = useState("");
  const [code, setCode] = useState("");
  const [hsnId, setHsnId] = useState('')
  const [salesPrice, setSalesPrice] = useState("")

  const [purchasePrice, setPurchasePrice] = useState('')
  const [offerPrice, setOfferPrice] = useState('')

  const [salesTaxType, setSalesTaxType] = useState("")
  const [purchaseTaxType, setPurchaseTaxType] = useState("")
  const [itemType, setItemType] = useState('')
  const [saleType, setSaleType] = useState("")
  const [searchValue, setSearchValue] = useState("");
  const [sizeList, setSizeList] = useState([])
  const [colorList, setColorList] = useState([])
  // const childRecord = useRef(0);
  const [itemPriceList, setItemPriceList] = useState([])
  const [sectionId, setSectionId] = useState('')
  const [gridIndex, setGridIndex] = useState();
  const [fields, setFields] = useState({});
  const [contextMenu, setContextMenu] = useState(null);
  const [mainCategory, setMainCategory] = useState("");
  const [subCategory, setSubCategory] = useState("");
  const [showSizeModal, setShowSizeModal] = useState(false);
  const [showColorModal, setShowColorModal] = useState(false);
  const [sku, setSku] = useState("");
  const [barcode, setBarcode] = useState("");
  const [childRecord, setChildRecord] = useState("")
  const [isSameAsBarcode, setIsSameAsBarcode] = useState(false);
  const [isSameSalesPrice, setIsSameSalesPrice] = useState(false);
  const [commonSalesPrice, setCommonSalesPrice] = useState("");
  const [isSamePurchasePrice, setIsSamePurchasePrice] = useState(false);
  const [commonPurchasePrice, setCommonPurchasePrice] = useState("");
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printId, setPrintId] = useState("");
  const syncedIdRef = useRef(null);
  const { data: printItemData } = useGetItemMasterByIdQuery(printId, { skip: !printId });

  const { refs, handlers, focusFirstInput } = useFormKeyboardNavigation();
  const {
    firstInputRef: nameRef,
    toggleButtonRef,
    saveCloseButtonRef,
    saveNewButtonRef,
  } = refs;
  const [isLegacyItem, setIsLegacyItem] = useState(false);

  const params = {
    companyId: secureLocalStorage.getItem(
      sessionStorage.getItem("sessionId") + "userCompanyId"
    ),
    branchId: secureLocalStorage.getItem(
      sessionStorage.getItem("sessionId") + "branchId"
    ),

  };

  const userRoleId = secureLocalStorage.getItem(
    sessionStorage.getItem("sessionId") + "userRoleId"
  )
  const userRole = secureLocalStorage.getItem(
    sessionStorage.getItem("sessionId") + "userRole"
  )
  const {
    data: allData,
    isLoading,
    isFetching,
  } = useGetItemMasterQuery({ params, searchParams: searchValue });


  const {
    // currentData (not data): RTK keeps returning the PREVIOUS item's result in
    // `data` while a new id loads, which leaked item 1's prices into item 2.
    currentData: singleData,
    isFetching: isSingleFetching,
    isLoading: isSingleLoading,
  } = useGetItemMasterByIdQuery(id, { skip: !id });

  const { data: roleData } = useGetRoleByIdQuery(userRoleId, {
    skip: !userRoleId,
  });

  const isSizeAddable = roleData?.data?.RoleOnPage?.filter((i) => i.page?.active == true && i.page?.name == "SIZE MASTER")?.[0]?.create == true
  const isColorAddable = roleData?.data?.RoleOnPage?.filter((i) => i.page?.active == true && i.page?.name == "COLOR MASTER")?.[0]?.create == true

  console.log(isSizeAddable, isColorAddable, "isSizeAddable", "isColorAddable", userRole)

  const [addData] = useAddItemMasterMutation();
  const [updateData] = useUpdateItemMasterMutation();
  const [removeData] = useDeleteItemMasterMutation();
  const [dispatchInvalidate] = useInvalidateTags();
  const [getNextItemCode] = useLazyGetNextItemCodeQuery();


  const {
    data: styleData,
  } = useGetStyleMasterQuery({ params, searchParams: searchValue });
  const {
    data: sizeData,
  } = useGetSizeMasterQuery({ params, searchParams: searchValue });

  const {
    data: colorData,
  } = useGetColorMasterQuery({ params, searchParams: searchValue });


  const {
    data: hsnData,
  } = useGetHsnMasterQuery({ params, searchParams: searchValue });

  const {
    data: sectionData,
  } = useGetSectionMasterQuery({ params, searchParams: searchValue });

  const {
    data: itemCategoryData,
  } = useGetItemCategoryQuery({ params, searchParams: searchValue });

  const {
    data: subCategoryData,
  } = useGetSubCategoryQuery({ params, searchParams: searchValue });


  const {
    data: locationData,
  } = useGetLocationMasterQuery({ params, searchParams: searchValue });

  const storeOptions = locationData ?
    locationData?.data?.filter(item => parseInt(item.locationId) === parseInt(1)) :
    [];



  const {
    data: itemControlData, isFetching: itemControlFetching, isLoading: itemControlLoading
  } = useGetItemControlPanelMasterQuery({ params, searchParams: searchValue });


  const AccessItemsColums = itemControlData?.data?.[0];
  const barcodeGenerationMethod = resolveBarcodeGenerationMethod(AccessItemsColums);
  const effectivePricingMode = isLegacyItem ? "STANDARD" : barcodeGenerationMethod;
  const disableLinkedRecordField = shouldDisableLinkedRecordField({
    childRecord,
    isLegacyItem,
  });


  const syncFormWithDb = useCallback(
    (data) => {
      if (!id) {
        setStyleId(data?.styleId ? data?.styleId : "")
        setSizeId(data?.sizeId ? data?.sizeId : "")
        setName(data?.name ? data?.name : "")
        setCode(data?.code ? data?.code : "")
        setSaleType(data?.saleType ? data?.saleType : "")
        setItemType(data?.itemType ? data?.itemType : "")
        setHsnId(data?.hsnId ? data?.hsnId : "")
        setPurchasePrice(data?.purchasePrice ? data?.purchasePrice : "")
        setPurchaseTaxType(data?.purchaseTaxType ? data?.purchaseTaxType : "")
        setSalesPrice(data?.salesPrice ? data?.salesPrice : "")
        setSalesTaxType(data?.salesTaxType ? data?.salesTaxType : "")
        setActive(id ? (data?.active ? data?.active : false) : true)
        setSectionId(data?.sectionId ? data?.sectionId : "")
        setOfferPrice(data?.offerPrice ? data?.offerPrice : "")
        setIsLegacyItem(false)
        setSku("")
        setBarcode("")
        setItemPriceList(barcodeGenerationMethod === "STANDARD" ? [createStandardPriceRow()] : [])
        setMainCategory(data?.mainCategoryId ? data?.mainCategoryId : "")
        setSubCategory(data?.subCategoryId ? data?.subCategoryId : "")
        setAliasName(data?.aliasName ? data?.aliasName : "")
        setIsSameAsBarcode(data?.isSameAsBarcode ? data?.isSameAsBarcode : false)
      } else {

        setName(data?.name ? data?.name : "")
        setCode(data?.code ? data?.code : "")
        setSaleType(data?.saleType ? data?.saleType : "")
        setItemType(data?.itemType ? data?.itemType : "")
        setHsnId(data?.hsnId ? data?.hsnId : "")
        setSizeId(data?.sizeId ? data?.sizeId : "")
        setPurchasePrice(data?.purchasePrice ? data?.purchasePrice : "")
        setPurchaseTaxType(data?.purchaseTaxType ? data?.purchaseTaxType : "")
        setSalesPrice(data?.salesPrice ? data?.salesPrice : "")
        setSalesTaxType(data?.salesTaxType ? data?.salesTaxType : "")
        setActive(id ? (data?.active ? data?.active : false) : true)
        setSectionId(data?.sectionId ? data?.sectionId : "")
        setOfferPrice(data?.offerPrice ? data?.offerPrice : "")
        setIsLegacyItem(Boolean(data?.isLegacy))
        setMainCategory(data?.mainCategoryId ? data?.mainCategoryId : "")
        setSubCategory(data?.subCategoryId ? data?.subCategoryId : "")
        setAliasName(data?.aliasName ? data?.aliasName : "")
        setIsSameAsBarcode(data?.isSameAsBarcode ? data?.isSameAsBarcode : false)

        const initialState = {};
        itemControlData?.data?.forEach((i) => {

          Object.keys(i)?.filter(key => key.toLowerCase().includes("field") && key !== "id" && !!i[key])?.map(key => {
            console.log(Object.keys(i), 'Object.keys(i)')
            initialState[i[key]] = data?.[key];
          })
        })

        setFields(initialState)
        setChildRecord(data?._count ? childRecordCountTotal(data?._count) : 0)

        if ((data?.isLegacy ? "STANDARD" : barcodeGenerationMethod) === "STANDARD") {
          setOfferPrice(data?.ItemPriceList?.[0]?.offerPrice ? data?.ItemPriceList?.[0]?.offerPrice : "")
          setSalesPrice(data?.ItemPriceList?.[0]?.salesPrice ? data?.ItemPriceList?.[0]?.salesPrice : "")
          setPurchasePrice(data?.ItemPriceList?.[0]?.purchasePrice ?? "")
          setSku(data?.ItemPriceList?.[0]?.sku ? data?.ItemPriceList?.[0]?.sku : "")
          setItemPriceList(data?.ItemPriceList?.length
            ? data.ItemPriceList.map(row => ({ ...row, ItemBarcodes: coerceLegacyBarcode(row) }))
            : [createStandardPriceRow()])

        } else {
          setItemPriceList(data?.ItemPriceList
            ? data.ItemPriceList.map(row => ({ ...row, ItemBarcodes: coerceLegacyBarcode(row) }))
            : [])
          const uniqueSizes = [...new Set(data?.ItemPriceList?.map(item => item.sizeId))];

          const uniqueColors = [...new Set(data?.ItemPriceList?.map(item => item.colorId))];
          setSizeList(
            uniqueSizes
              ? uniqueSizes?.map((item) => {
                return {
                  value: item,
                  label: findFromList(item, sizeData?.data, "name"),

                };
              })
              : []
          );
          setColorList(
            uniqueColors
              ? uniqueColors?.map((item) => {
                return {
                  value: item,
                  label: findFromList(item, colorData?.data, "name"),

                };
              })
              : []
          );
        }
      }
    },
    [barcodeGenerationMethod, effectivePricingMode, id, itemControlData?.data, sizeData?.data, colorData?.data]
  );

  console.log(itemPriceList, "itemPriceList")

  useEffect(() => {
    // Forget the last sync when the modal is closed, so reopening the same item
    // reloads saved values and discards unsaved edits.
    if (!id || !form) {
      syncedIdRef.current = null;
    }
    if (
      form && id && singleData?.data && !isSingleFetching &&
      String(singleData.data.id) === String(id) &&
      syncedIdRef.current !== id
    ) {
      syncFormWithDb(singleData.data);
      syncedIdRef.current = id;
    }
  }, [form, isSingleFetching, isSingleLoading, id, syncFormWithDb, singleData]);

  // Sync the 'barcode' state with the primary barcode of the first price row (for UI conditions)
  useEffect(() => {
    if (effectivePricingMode === "STANDARD" && itemPriceList?.[0]?.ItemBarcodes) {
      const primaryBarcode = (itemPriceList[0].ItemBarcodes.find(b => b.barcodeType === "REGULAR")?.barcode ||
        itemPriceList[0].ItemBarcodes[0]?.barcode || "").trim();
      if (barcode !== primaryBarcode) {
        setBarcode(primaryBarcode);
      }
    }
  }, [itemPriceList, effectivePricingMode, barcode]);

  // Sync SKU(s) with primary Barcode(s) when 'isSameAsBarcode' is enabled
  useEffect(() => {
    if (isSameAsBarcode) {
      if (effectivePricingMode === "STANDARD") {
        const primaryBarcode = (itemPriceList?.[0]?.ItemBarcodes?.find(b => b.barcodeType === "REGULAR")?.barcode ||
          itemPriceList?.[0]?.ItemBarcodes?.[0]?.barcode || "").trim();
        if (primaryBarcode && sku !== primaryBarcode) {
          setSku(primaryBarcode);
        }
      } else if (itemPriceList.length > 0) {
        // For Size/Color modes, sync each row's SKU with its own primary barcode
        let changed = false;
        const nextList = itemPriceList.map(item => {
          const primaryBarcode = (item.ItemBarcodes?.find(b => b.barcodeType === "REGULAR")?.barcode ||
            item.ItemBarcodes?.[0]?.barcode || "").trim();
          if (primaryBarcode && item.sku !== primaryBarcode) {
            changed = true;
            return { ...item, sku: primaryBarcode };
          }
          return item;
        });
        if (changed) {
          setItemPriceList(nextList);
        }
      }
    }
  }, [isSameAsBarcode, itemPriceList, effectivePricingMode, sku]);

  // Sync all sales prices when 'isSameSalesPrice' is enabled
  useEffect(() => {
    if (isSameSalesPrice && commonSalesPrice !== "") {
      if (itemPriceList.length > 0) {
        let changed = false;
        const nextList = itemPriceList.map(item => {
          if (item.salesPrice !== commonSalesPrice) {
            changed = true;
            return { ...item, salesPrice: commonSalesPrice };
          }
          return item;
        });
        if (changed) {
          setItemPriceList(nextList);
        }
      }
    }
  }, [isSameSalesPrice, commonSalesPrice, itemPriceList]);

  // Sync all purchase prices when 'isSamePurchasePrice' is enabled
  useEffect(() => {
    if (isSamePurchasePrice && commonPurchasePrice !== "" && itemPriceList.length > 0) {
      let changed = false;
      const nextList = itemPriceList.map(item => {
        if (item.purchasePrice !== commonPurchasePrice) {
          changed = true;
          return { ...item, purchasePrice: commonPurchasePrice };
        }
        return item;
      });
      if (changed) {
        setItemPriceList(nextList);
      }
    }
  }, [isSamePurchasePrice, commonPurchasePrice, itemPriceList]);



  const data = {
    id,
    styleId,
    sizeId,
    name,
    code,
    saleType,
    itemType,
    hsnId,
    active,
    isLegacy: isLegacyItem,
    isSameAsBarcode,
    itemPriceList: effectivePricingMode === "STANDARD" ?
      [{
        id: itemPriceList?.[0]?.id,
        itemId: itemPriceList?.[0]?.itemId,
        sizeId: null,
        colorId: null,
        offerPrice,
        salesPrice,
        purchasePrice,
        sku: sku?.trim() || "",
        ItemBarcodes: itemPriceList?.[0]?.ItemBarcodes || [],
        MinimumStockQty: validateLocationThresholdRows(itemPriceList?.[0]?.MinimumStockQty || []).cleanedRows
      }] :
      sanitizePriceRowsForSave(itemPriceList),
    sectionId,
    fields: Object.values(fields),
    mainCategory,
    subCategory,
    aliasName

  };

  const validateData = (data) => {


    if (!data.name || !data?.code || !data?.hsnId || !data?.mainCategory || !data?.subCategory) {
      return false;
    }

    if (effectivePricingMode === "STANDARD") {
      const standardPrice = data?.itemPriceList?.[0];
      const hasBarcodes = (standardPrice?.ItemBarcodes || []).some(b => b.barcode?.trim());
      if (!hasBarcodes || !standardPrice?.salesPrice?.trim()) {
        return false;
      }
    }

    const hasStockAlertErrors = (effectivePricingMode === "STANDARD" ? [itemPriceList?.[0]] : itemPriceList)
      .filter(Boolean)
      .some((priceRow) => validateLocationThresholdRows(priceRow?.MinimumStockQty || []).hasErrors);

    if (hasStockAlertErrors) {
      return false;
    }

    if (data.name && data?.code) {
      return true;
    }
    return false;
  };

  // The "Same Sales/Purchase Price" toggles drive effects that overwrite every
  // price row, so they must never survive into the next item that is opened.
  const resetPriceSyncState = () => {
    setIsSameSalesPrice(false)
    setCommonSalesPrice("")
    setIsSamePurchasePrice(false)
    setCommonPurchasePrice("")
  };

  // Clear the previous item's price values before another item is loaded,
  // so nothing from it can be shown or saved against the next item.
  const clearPriceFields = () => {
    setPurchasePrice("")
    setSalesPrice("")
    setOfferPrice("")
    setSku("")
    setItemPriceList([])
  };

  const handleSubmitCustom = async (callback, data, text, nextProcess) => {
    try {
      let returnData;
      if (text === "Updated") {
        returnData = await callback(data).unwrap();
      } else {
        returnData = await callback(data).unwrap();
      }
      if (returnData?.statusCode === 1) {
        Swal.fire({
          icon: "warning",
          title: returnData?.message || "Unable to save item",
        });
        return;
      }
      resetPriceSyncState();
      if (onSuccess) {

        onSuccess(returnData?.data);
        dispatchInvalidate();

        return;
      }


      setId("")
      dispatchInvalidate();

      Swal.fire({
        title: text + "  " + "Successfully",
        icon: "success",
        draggable: true,
        timer: 1000,
        showConfirmButton: false,
        didOpen: () => {
          Swal.showLoading();
        },
      });
      console.log(nextProcess, 'nextProcess')
      if (nextProcess == "new") {
        syncFormWithDb(undefined)
        onNew()
      } else {
        setForm(false)
      }
    } catch (error) {
      console.log("handle error", error);
      Swal.fire({
        icon: 'error',
        title: 'Submission error',
        text: error?.data?.message || 'Something went wrong!',
      });
      // Re-sync form with original data so deleted variants reappear
      if (id && singleData?.data) {
        syncFormWithDb(singleData.data);
      }
    }
  };

  const saveData = (nextProcess) => {

    const mandatoryFields = ["salesPrice"]


    let foundItem;
    if (id) {
      foundItem = allData?.data
        ?.filter((i) => i.id !== id)
        ?.some(
          (item) =>
            item.name?.trim().toLowerCase() === name?.trim().toLowerCase()
        );
    } else {
      foundItem = allData?.data?.some(
        (item) => item.name?.trim().toLowerCase() === name?.trim().toLowerCase()
      );
    }

    let foundCode;
    if (id) {
      foundCode = allData?.data
        ?.filter((i) => i.id !== id)
        ?.some(
          (item) =>
            item.code?.trim().toLowerCase() === code?.trim().toLowerCase()
        );
    } else {
      foundCode = allData?.data?.some(
        (item) => item.code?.trim().toLowerCase() === code?.trim().toLowerCase()
      );
    }


    if (!validateData(data)) {
      const hasStockAlertErrors = (effectivePricingMode === "STANDARD" ? [itemPriceList?.[0]] : itemPriceList)
        .filter(Boolean)
        .some((priceRow) => validateLocationThresholdRows(priceRow?.MinimumStockQty || []).hasErrors);
      Swal.fire({
        title: hasStockAlertErrors ? "Please fix the stock alert rows before saving." : "Please fill all required fields...!",
        icon: "warning",
        timer: 1000,
      });
      return;
    }

    if (itemPriceList?.length <= 0) {
      Swal.fire({
        text: "Please Fill The Item Priceing Information ",
        icon: "warning",
        timer: 1500,
        showConfirmButton: false,
      });
      return false;

    }


    if (itemPriceList?.filter(i => i.sizeId == null && i.colorId == null)?.length > 1) {
      Swal.fire({
        text: "Please select only one size and color.",
        icon: "warning",
        timer: 1500,
        showConfirmButton: false,
      });
      return false;
    }

    if (effectivePricingMode !== "STANDARD") {
      if (
        !isGridDatasValid(
          data?.itemPriceList,
          false,
          mandatoryFields,
        )
      ) {
        Swal.fire({
          title: "Please fill all Item Price List Mandatory fields...!",
          icon: "warning",
        });
        return;
      }
      // if (code.trim().length !== 4) {
      //   Swal.fire({
      //     text: "The Item Code should be must be 4 digits.",
      //     icon: "warning",
      //     timer: 1500,
      //     showConfirmButton: false,
      //   });
      //   return false;
      // }

    }




    if (foundItem) {
      Swal.fire({
        text: "The Item Name already exists.",
        icon: "warning",
        timer: 1500,
        showConfirmButton: false,
      });
      return false;
    }

    if (foundCode) {
      Swal.fire({
        text: "The Item Code already exists.",
        icon: "warning",
        timer: 1500,
        showConfirmButton: false,
      });
      return false;
    }



    if (id) {
      if (!window.confirm("Are you sure update the details ...?")) {
        return;
      }
    }
    if (id) {
      handleSubmitCustom(updateData, data, "Updated", nextProcess);
    } else {
      handleSubmitCustom(addData, data, "Added", nextProcess);
    }
  };

  const handleDelete = async (id, childRecord) => {
    // if (childRecordCount(childRecord)) {
    //   Swal.fire({
    //     icon: "error",
    //     title: "Child record Exists",
    //   });
    //   return;
    // }
    if (id) {
      if (!window.confirm("Are you sure to delete...?")) {
        return;
      }
      if (data?.data?.childRecord > 0) {
        Swal.fire({
          icon: "error",
          title: "Child record Exists",
          text: "Data cannot be deleted!",
        });
      } else {
        try {
          let deldata = await removeData(id).unwrap();
          if (deldata?.statusCode == 1) {
            Swal.fire({
              icon: "error",
              title: deldata?.message || "Data cannot be deleted!",
            });
            return;
          }
          setId("");
          dispatchInvalidate();
          Swal.fire({
            title: "Deleted Successfully",
            icon: "success",
            timer: 1000,
          });
          setForm(false);
        } catch (error) {
          Swal.fire({
            icon: "error",
            title: "Submission error",
            text: error.data?.message || "Something went wrong!",
          });
          setForm(false);
        }
      }
    }
  };

  const handleKeyDown = (event) => {
    let charCode = String.fromCharCode(event.which).toLowerCase();
    if ((event.ctrlKey || event.metaKey) && charCode === "s") {
      event.preventDefault();
      saveData();
    }
  };

  const onNew = () => {
    setId("");
    setForm(true);
    setSearchValue("");
    syncFormWithDb(undefined);
    setReadOnly(false);
    setSizeList([]);
    setColorList([]);
    setGridIndex(null);
    setIsLegacyItem(false);
    setItemPriceList(barcodeGenerationMethod === "STANDARD" ? [createStandardPriceRow()] : []);
    resetPriceSyncState();
  };

  const ACTIVE = (
    <div className="bg-gradient-to-r from-green-200 to-green-500 inline-flex items-center justify-center rounded-full border-2 w-6 border-green-500 shadow-lg text-white hover:scale-110 transition-transform duration-300">
      <Power size={10} />
    </div>
  );
  const INACTIVE = (
    <div className="bg-gradient-to-r from-red-200 to-red-500 inline-flex items-center justify-center rounded-full border-2 w-6 border-red-500 shadow-lg text-white hover:scale-110 transition-transform duration-300">
      <Power size={10} />
    </div>
  );

  const columns = [
    {
      header: "S.No",
      accessor: (item, index) => parseInt(index) + parseInt(1),
      className: "font-medium text-gray-900 text-center w-[10px] py-1",
      search: "",
    },
    {
      header: "Item Name",
      accessor: (item) => item.name,
      className: "font-medium text-gray-900  w-[350px]  py-1  px-2",
      search: "Item Name",
    },
    {
      header: "Item Code",
      accessor: (item) => item.code,
      className: "font-medium text-gray-900  w-[150px]  py-1  px-2",
      search: "Item Code",
    },
    {
      header: "Sales Price",
      accessor: (item) => item.isLegacy ? item.ItemPriceList?.[0]?.salesPrice : "--",
      className: "font-medium text-gray-900  text-right w-[150px]  py-1  px-2",
    },
    // {
    //   header: "Offer Price",
    //   accessor: (item) => item.isLegacy ? item.ItemPriceList[0].offerPrice : "--",
    //   className: "font-medium text-gray-900  text-right w-[150px]  py-1  px-2",
    // },

    {
      header: "Status",
      accessor: (item) => (item.active ? ACTIVE : INACTIVE),
      className: "font-medium text-gray-900 text-center w-[10px] py-1",
      search: "",
    },
  ];

  const handleView = (id) => {
    resetPriceSyncState();
    clearPriceFields();
    setId(id);
    setForm(true);
    setReadOnly(true);
  };

  const handleEdit = (id) => {
    resetPriceSyncState();
    clearPriceFields();
    setId(id);
    setForm(true);
    setReadOnly(false);
  };

  const handlePrintReport = (id) => {
    setPrintId(id);
    setIsPrintModalOpen(true);
  };





  function handleInputChange(value, index, field) {
    setItemPriceList(orderDetails => {
      const newBlend = structuredClone(orderDetails);
      newBlend[index][field] = value;
      if (field === "barcode" && isSameAsBarcode) {
        newBlend[index]["sku"] = value;
      }
      return newBlend
    }
    );
  };

  const handleCodeChange = (val) => {
    setCode(val);
    if (!val) return;

    const exists = allData?.data?.some(item =>
      item.id !== id && item.code?.trim().toLowerCase() === val.trim().toLowerCase()
    );

    if (exists) {
      Swal.fire({
        text: "The Item Code already exists.",
        icon: "warning",
        timer: 1500,
        showConfirmButton: false,
      });
      setTimeout(() => setCode(""), 0);
    }
  };

  function handleMinimumStockRowsChange(rowIndex, rows) {
    setItemPriceList(orderDetails => {
      const newBlend = structuredClone(orderDetails);
      if (!newBlend[rowIndex]) {
        return orderDetails;
      }
      newBlend[rowIndex].MinimumStockQty = rows;
      return newBlend;
    });
  };

  function getLowStockSummary(item) {
    const configuredCount = getConfiguredLocationAlertCount(item?.MinimumStockQty || []);
    return configuredCount ? `${configuredCount} locations set` : "No alerts set";
  }







  const generateBarcodeValue = (code, sizeName, item) => {
    const colorCode = (findFromList(item?.colorId, colorData?.data, "code") ?? "000").slice(0, 3);
    const sizeCode = (findFromList(item?.sizeId, sizeData?.data, "code") ?? "00").slice(0, 3);
    const shortName = code
      ?.replace(/\s+/g, "")   // remove spaces
      ?.toUpperCase()
      ?.slice(0, 8) || "";

    return `WR${shortName}${colorCode?.toUpperCase() || ""}${sizeCode?.toUpperCase() || ""}`;
  };

  function setItems() {
    if (isLegacyItem || !sizeList?.length) return;

    const newCombinations = colorList?.length
      ? sizeList.flatMap(size =>
        colorList.map(color => ({
          sizeId: size.value === "null" ? null : parseInt(size.value) || size.value,
          sizeName: size.label,
          colorId: color.value === "null" ? null : parseInt(color.value) || color.value,
          colorName: color.label
        })))
      : sizeList.map(size => ({
        sizeId: size.value === "null" ? null : parseInt(size.value) || size.value,
        sizeName: size.label,
        colorId: null,
        colorName: null
      }));

    // For comparison, use string keys
    const newCombinationKeys = newCombinations.map(c => `${c.sizeId}-${c.colorId}`);

    if (id) {
      const existingCombinationsKeys = itemPriceList.map(item => `${item.sizeId}-${item.colorId}`);
      const removedCombinations = existingCombinationsKeys.filter(key => !newCombinationKeys.includes(key));

      if (removedCombinations.length) {
        // Prevent removal if any of the removed variants are in use
        const inUseRemoved = itemPriceList.find(item => removedCombinations.includes(`${item.sizeId}-${item.colorId}`) && item.inUse);
        if (inUseRemoved) {
          Swal.fire({
            icon: 'error',
            title: 'Cannot remove variant',
            text: 'One or more of the size/color variants you are trying to remove is already used in a transaction and cannot be deleted.',
          });

          // Re-sync dropdowns with current itemPriceList
          const uniqueSizes = [...new Set(itemPriceList.map(item => item.sizeId))];
          const uniqueColors = [...new Set(itemPriceList.map(item => item.colorId))];
          setSizeList(uniqueSizes.map(item => ({ value: item, label: findFromList(item, sizeData?.data, "name") })));
          setColorList(uniqueColors.filter(c => c !== null).map(item => ({ value: item, label: findFromList(item, colorData?.data, "name") })));
          return;
        }

        if (!window.confirm("Changing size/color will remove existing price details for the removed combinations. Do you want to proceed?")) {
          return;
        }
      }

      const updatedList = newCombinations.map(combo => {
        const existing = itemPriceList.find(item => String(item.sizeId) === String(combo.sizeId) && String(item.colorId) === String(combo.colorId));

        if (existing) {
          // Update barcode but keep prices and other data
          return {
            ...existing,
            ItemBarcodes: existing.ItemBarcodes?.length
              ? existing.ItemBarcodes
              : [{ barcode: generateBarcodeValue(code, existing.sizeName, existing), barcodeType: "REGULAR", active: true }]
          };
        } else {
          // New combination
          const newItem = {
            sizeId: combo.sizeId,
            sizeName: combo.sizeName,
            colorId: combo.colorId,
            colorName: combo.colorName,
            purchasePrice: 0,
            salesPrice: 0,
            MinimumStockQty: [createEmptyLocationThreshold()]
          };
          return {
            ...newItem,
            ItemBarcodes: [{ barcode: generateBarcodeValue(code, combo.sizeName, newItem), barcodeType: "REGULAR", active: true }]
          };
        }
      });
      setItemPriceList(updatedList);
    } else {
      const itemPriceArray = newCombinations.map(combo => {
        const newItem = {
          sizeId: combo.sizeId,
          sizeName: combo.sizeName,
          colorId: combo.colorId,
          colorName: combo.colorName,
          purchasePrice: 0,
          salesPrice: 0,
          MinimumStockQty: [createEmptyLocationThreshold()]
        };
        return {
          ...newItem,
          ItemBarcodes: [{ barcode: generateBarcodeValue(code, combo.sizeName, newItem), barcodeType: "REGULAR", active: true }]
        };
      });
      setItemPriceList(itemPriceArray);
    }
  }

  const handleRightSubGridClick = (event, rowIndex, type) => {
    event.preventDefault();
    setContextMenu({
      mouseX: event.clientX,
      mouseY: event.clientY,
      rowId: rowIndex,
      type,
    });
  };

  const handleCloseContextMenu = () => {
    setContextMenu(null);
  };
  const handleDeleteRow = (id) => {
    if (itemPriceList[id]?.inUse) {
      Swal.fire({
        icon: 'error',
        title: 'Cannot delete variant',
        text: 'This variant is already used in sales, purchase, or stock and cannot be removed.',
      });
      return;
    }
    console.log(id, "idddddddddddddddd");

    setItemPriceList((prevItemPriceList) => {
      console.log(prevItemPriceList, "prevItemPriceList");
      return prevItemPriceList?.filter((_, index) => index !== id);
    });
  };


  const firstInputFocus = useRef(null);
  const formRef = useRef(null);

  useEffect(() => {
    if (form && formRef.current) {
      const firstInput = formRef.current.querySelector('input');
      if (firstInput) firstInput.focus();
    }
  }, [form]);

  const handleNameChange = (val) => {
    const formatted = val ? val.charAt(0).toUpperCase() + val.slice(1) : val;
    setName(formatted);
    // if (!id) { // Only auto-fill for new records or when no ID is present
    setAliasName(formatted);
    // }
  };
  useEffect(() => {
    if (!itemControlData?.data?.length) return;

    const initialState = {};
    itemControlData?.data?.forEach((i) => {
      console.log(Object.keys(i)?.filter(key => key.toLowerCase().includes("field") && !!i[key]), "keys");

      Object.keys(i)?.filter(key => key.toLowerCase().includes("field") && !!i[key])?.map(key => {
        initialState[i[key]] = "";

      })
    })
    // console.log(initialState, "initialState");

    setFields(initialState);
  }, [itemControlData, itemControlLoading, itemControlFetching]);

  useEffect(() => {
    if (form && effectivePricingMode === "STANDARD" && itemPriceList.length === 0) {
      setItemPriceList([createStandardPriceRow()]);
    }
  }, [form, effectivePricingMode, itemPriceList.length]);

  useEffect(() => {
    if (isSameAsBarcode) {
      if (effectivePricingMode === "STANDARD") {
        setSku(barcode);
      } else {
        setItemPriceList(prev => prev.map(item => ({ ...item, sku: item.barcode })));
      }
    }
  }, [isSameAsBarcode, barcode, itemPriceList.length, effectivePricingMode]);



  const input1Ref = useRef(null);
  const input2Ref = useRef(null);
  const input3Ref = useRef(null);

  const formBody = (
    <div className="h-full flex flex-col bg-gray-200">
      <div className="border-b py-2 px-4 mt-4 mx-3 flex justify-between items-center sticky top-0 z-10 bg-white">
        <div className="flex items-center gap-2">
          <h2 className="text-lg px-2 py-0.5 font-semibold text-gray-800">
            {id
              ? !readOnly
                ? "Edit Item"
                : "Item Master"
              : "Add New Item"}
          </h2>
        </div>
        <div className="flex gap-2">
          {readOnly && (
            <button
              type="button"
              onClick={() => {
                if (onClose) onClose();
                setForm(false);
                setSearchValue("");
                setId(false);
                resetPriceSyncState();
              }}
              className="px-3 py-1 text-red-600 hover:bg-red-600 hover:text-white border border-red-600 text-xs rounded"
            >
              Cancel
            </button>
          )}
          <div className="flex gap-2">
            {!readOnly && (
              <button
                type="button"
                onClick={() => {
                  saveData("close")
                }}
                className="px-3 py-1 hover:bg-blue-600 hover:text-white rounded text-blue-600 
            border border-blue-600 flex items-center gap-1 text-xs disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Check size={14} />
                {id ? "Update" : "Save & close"}
              </button>
            )}
          </div>
          {!onSuccess && (
            <div className="flex gap-2">
              {(!readOnly && !id) && (
                <button
                  type="button"
                  onClick={() => {
                    saveData("new")
                  }}
                  className="px-3 py-1 hover:bg-green-600 hover:text-white rounded text-green-600 
            border border-green-600 flex items-center gap-1 text-xs disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Check size={14} />
                  {"Save & New"}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3">
        <div ref={formRef} className="bg-gray-50 p-2 rounded-lg h-full min-h-0">
          <fieldset className="flex h-full min-h-0 flex-col overflow-hidden border border-gray-300 rounded-lg p-2 bg-white">
            <legend className="px-2 text-sm font-semibold text-gray-700">
              <span className="inline-flex items-center gap-2">
                <span>Item Information</span>
                {isLegacyItem && (
                  <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-amber-700">
                    Legacy item
                  </span>
                )}
              </span>
            </legend>
            <div className="grid flex-1 min-h-0 grid-cols-12 gap-4 content-start overflow-y-auto overflow-x-hidden pr-1">
              <div className="col-span-4">
                <TextInputNew1
                  name="Item Name"
                  value={name}
                  setValue={handleNameChange}
                  required
                  readOnly={readOnly}
                  disabled={disableLinkedRecordField}
                  ref={nameRef}
                />
              </div>
              <div className="col-span-3">
                <TextInputNew1
                  name="Alias Name"
                  type="text"
                  value={aliasName}
                  setValue={setAliasName}
                  required={true}
                  readOnly={readOnly}
                  disabled={disableLinkedRecordField}
                />
              </div>
              <div className="col-span-2">
                <DropdownInputNew
                  name="Sale Type"
                  options={saleTypeList}
                  value={saleType}
                  setValue={(val) => {
                    setSaleType(val);
                    if (!id && val) {
                      getNextItemCode({ saleType: val }).unwrap().then(res => {
                        if (res?.statusCode === 0) {
                          setCode(res?.data);
                        }
                      }).catch(err => {
                        console.error("Error fetching next item code", err);
                      });
                    } else if (!id && !val) {
                      setCode("");
                    }
                  }}
                  required
                  readOnly={readOnly || !!id}
                  disabled={disableLinkedRecordField}
                />{console.log(code, "code")}
              </div>
              <div className="col-span-2">
                <TextInputNew1
                  name="Item Code"
                  value={code}
                  setValue={handleCodeChange}
                  // setValue={setCode}

                  readOnly={true}
                  disabled={disableLinkedRecordField}
                  required={true}
                  max={4}
                  placeholder="Auto Generated"
                />
              </div>
              <div className="col-span-2">
                <DropdownInputNew
                  name="HSN"
                  options={hsnData?.data?.filter(item => id || item.active).map(item => ({
                    show: item?.country?.name ? `${item.name} (${item.country.name})` : item.name,
                    value: item.id,
                    _count: item?._count
                  }))}
                  value={hsnId}
                  setValue={setHsnId}
                  required
                  readOnly={readOnly}
                  disabled={disableLinkedRecordField}
                  addNewLabel="+ Add New HSN"
                  childComponent={HsnMaster}
                  addNewModalWidth="w-[45%] h-[400px]"
                  searchable={true}
                  ref={input1Ref}
                  nextRef={input2Ref}
                />
              </div>
              {AccessItemsColums?.sectionType && (
                <div className="col-span-2">
                  <DropdownInputNew
                    name="Section Type"
                    options={dropDownListObject(
                      id ? sectionData?.data : sectionData?.data?.filter(item => item.active),
                      "name",
                      "id"
                    )}
                    value={sectionId}
                    setValue={setSectionId}
                    required
                    readOnly={readOnly}
                    disabled={disableLinkedRecordField}
                    addNewLabel="+ Add New Section"
                    childComponent={SectionMaster}
                    addNewModalWidth="w-[45%] h-[400px]"
                    searchable={true}
                  />
                </div>
              )}
              <div className="col-span-2">
                <DropdownInputNew
                  name="Item Category"
                  options={dropDownListObject(
                    id ? itemCategoryData?.data : itemCategoryData?.data?.filter(item => item.active),
                    "name",
                    "id"
                  )}
                  value={mainCategory}
                  setValue={setMainCategory}
                  required
                  readOnly={readOnly}
                  disabled={disableLinkedRecordField}
                  addNewLabel="+ Add New Category"
                  childComponent={ItemCategroyMaster}
                  addNewModalWidth="w-[45%] h-[400px]"
                  searchable={true}
                  ref={input2Ref}
                  nextRef={input3Ref}
                />
              </div>
              <div className="col-span-2">
                <DropdownInputNew
                  name="Sub Category"
                  options={dropDownListObject(
                    id ? subCategoryData?.data?.filter(item => item.itemCategoryId == mainCategory) : subCategoryData?.data?.filter(item => item.active && item.itemCategoryId == mainCategory),
                    "name",
                    "id"
                  )}
                  value={subCategory}
                  setValue={setSubCategory}
                  required
                  readOnly={readOnly || !mainCategory}
                  disabled={disableLinkedRecordField}
                  addNewLabel="+ Add New  Sub Category"
                  childComponent={SubCategoryMaster}
                  addNewModalWidth="w-[45%] h-[300px]"
                  searchable={true}
                  ref={input3Ref}
                />
              </div>
              {Object.keys(fields).map((key) => (
                <div
                  key={key}
                  className={`${key.toLowerCase() === "description" ? "col-span-4" : "col-span-2"}`}
                >
                  <TextInputNew1
                    name={capitalizeFirstLetter(key)}
                    value={fields[key]}
                    setValue={(val) =>
                      setFields((prev) => ({
                        ...prev,
                        [key]: val,
                      }))
                    }
                    width="w-full px-2"
                  />
                </div>
              ))}
              <div className="col-span-1 ">
                <ToggleButton name="Status" options={statusDropdown} value={active} setActive={setActive} required={true} readOnly={readOnly} />
              </div>
              <fieldset className="col-span-12 flex min-h-0 max-h-[380px] flex-col overflow-hidden border border-gray-300 rounded-lg">
                <legend className="px-2 text-sm font-semibold text-gray-700">
                  {isLegacyItem ? "Legacy Pricing Information" : "Pricing Information"}
                </legend>
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                  {effectivePricingMode == "STANDARD" && (
                    <div className="grid min-h-0 flex-1 grid-cols-12 gap-3 px-2 pb-2">
                      <div className="col-span-8 min-h-0">
                        <div className="grid grid-cols-9 items-start gap-4">
                          <div className="col-span-2">
                            <TextInputNew1
                              name="Barcode"
                              value={itemPriceList?.[0]?.ItemBarcodes?.[0]?.barcode || ""}
                              setValue={(val) => {
                                const formattedBarcode = val.toUpperCase();
                                setItemPriceList(prev => {
                                  const updated = structuredClone(prev);
                                  if (!updated[0]) return prev;
                                  if (!updated[0].ItemBarcodes || updated[0].ItemBarcodes.length === 0) {
                                    updated[0].ItemBarcodes = [{ barcode: formattedBarcode, barcodeType: "REGULAR", active: true }];
                                  } else {
                                    updated[0].ItemBarcodes[0].barcode = formattedBarcode;
                                  }
                                  return updated;
                                });
                              }}
                              readOnly={readOnly || (id ? disableLinkedRecordField : false)}
                              required={true}
                            />
                          </div>
                          <div className="col-span-2">
                            <div className="flex flex-col gap-1">
                              <label className="block text-xs font-bold text-gray-600">
                                Sku
                              </label>
                              <div className="flex items-center gap-2">
                                <label className="flex items-center gap-1 text-[10px] whitespace-nowrap text-gray-500 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={isSameAsBarcode}
                                    onChange={(e) => setIsSameAsBarcode(e.target.checked)}
                                    className="accent-blue-600 w-3 h-3"
                                  />
                                  <span>Same</span>
                                </label>
                                {isSameAsBarcode && barcode !== "" ? (
                                  <div className="flex-1 px-2 py-1.5 text-xs bg-slate-50 border border-gray-200 rounded-lg italic text-gray-500 truncate">
                                    {sku}
                                  </div>
                                ) : (
                                  <TextInputNew1
                                    name="Sku"
                                    value={sku}
                                    setValue={setSku}
                                    readOnly={readOnly}
                                    disabled={id ? disableLinkedRecordField : false}
                                    required={true}
                                    labelHidden={true}
                                    width="flex-1"
                                  />
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="col-span-1">
                            <TextInputNew1
                              name="Sales Price"
                              value={salesPrice}
                              setValue={setSalesPrice}
                              readOnly={readOnly}
                              disabled={id ? disableLinkedRecordField : false}
                              required={true}
                            />
                          </div>
                          <div className="col-span-2">
                            <TextInputNew1
                              name="Purchase Price"
                              value={purchasePrice}
                              setValue={setPurchasePrice}
                              readOnly={readOnly}
                              disabled={id ? disableLinkedRecordField : false}
                            // required={true}
                            />
                          </div>
                          {/* <div className="col-span-1">
                            <TextInputNew1
                              name="Offer Price"
                              value={offerPrice}
                              setValue={setOfferPrice}
                              readOnly={readOnly}
                              disabled={id ? disableLinkedRecordField : false}
                            />
                          </div> */}
                          {/* <div className="col-span-3 col-start-7 max-w-[230px]">
                            <button
                              type="button"
                              onClick={() => setGridIndex((prev) => (prev === 0 ? null : 0))}
                              className="mt-5 w-full whitespace-nowrap rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1.5 text-left text-[11px] font-medium leading-tight text-indigo-700 hover:bg-indigo-100"
                            >
                              Stock Alerts: {getLowStockSummary(itemPriceList?.[0])}
                            </button>
                          </div> */}
                        </div>
                      </div>
                      {/* <div className="col-span-4 h-[220px] min-h-0">
                        {gridIndex === 0 && itemPriceList[0] ? (
                          <LocationStockEditor
                            rows={itemPriceList[0]?.MinimumStockQty || []}
                            onChange={(rows) => handleMinimumStockRowsChange(0, rows)}
                            locationOptions={id ? storeOptions : storeOptions?.filter((i) => i.active)}
                            readOnly={readOnly}
                            title="Stock Alerts"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-gray-300 bg-gray-50 px-4 text-center text-xs text-gray-500">
                            Select the stock alerts button to edit location-wise stock alerts.
                          </div>
                        )}
                      </div> */}
                    </div>
                  )}
                  {effectivePricingMode != "STANDARD" && (
                    <>
                      <div className="grid grid-cols-12 gap-4 px-2 pb-3">
                        {(effectivePricingMode == "SIZE" || effectivePricingMode == "SIZE_COLOR") && (
                          <div className="col-span-3">
                            <div className="flex items-end gap-1">
                              <div className="flex-1">
                                <MultiSelectDropdownNew
                                  name="Sizes"
                                  required={true}
                                  disabled={readOnly || isLegacyItem}
                                  options={multiSelectOption(id ? sizeData?.data?.filter(i => i.code) : sizeData?.data?.filter(i => i.active && i.code) || [], "name", "id")}
                                  selected={sizeList}
                                  setSelected={(value) => {
                                    setSizeList(value)
                                  }}
                                />
                              </div>

                              {(userRole == "DEFAULT ADMIN" || isSizeAddable) && (
                                <button
                                  type="button"
                                  onClick={() => setShowSizeModal(true)}
                                  className="mb-1 p-1.5 bg-indigo-50 text-indigo-600 rounded-md hover:bg-indigo-100 border border-indigo-200"
                                  title="Add New Size"
                                >
                                  <Plus size={16} />
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                        {(effectivePricingMode == "SIZE_COLOR") && (
                          <div className="col-span-3">
                            <div className="flex items-end gap-1">
                              <div className="flex-1">
                                <MultiSelectDropdownNew
                                  name="Colors"
                                  required={true}
                                  disabled={readOnly || isLegacyItem}
                                  options={multiSelectOption(id ? colorData?.data?.filter(i => i.code) : colorData?.data?.filter(i => i.active && i.code) || [], "name", "id")}
                                  selected={colorList}
                                  setSelected={(value) => {
                                    setColorList(value)
                                  }}
                                />
                              </div>
                              {(userRole == "DEFAULT ADMIN" || isColorAddable) && (

                                <button
                                  type="button"
                                  onClick={() => setShowColorModal(true)}
                                  className="mb-1 p-1.5 bg-indigo-50 text-indigo-600 rounded-md hover:bg-indigo-100 border border-indigo-200"
                                  title="Add New Color"
                                >
                                  <Plus size={16} />
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                        {(effectivePricingMode == "SIZE" || effectivePricingMode == "SIZE_COLOR") && (
                          <button
                            type="button"
                            onClick={() => {
                              if (!name) {
                                Swal.fire({
                                  icon: "error",
                                  text: "Please enter item name",
                                })
                                return
                              }
                              if (!code) {
                                Swal.fire({
                                  icon: "error",
                                  text: "Please enter item code",
                                })
                                return
                              }

                              // if (code?.length !== 4) {
                              //   Swal.fire({
                              //     icon: "error",
                              //     text: "Please enter 4 digit item code",
                              //   })
                              //   return
                              // }
                              if (sizeList.length === 0) {
                                // toast.error("Please select at least one size")
                                Swal.fire({
                                  icon: "error",
                                  text: "Please select at least one size",
                                })
                                return
                              }
                              if (effectivePricingMode == "SIZE_COLOR" && colorList.length === 0) {
                                // toast.error("Please select at least one color")
                                Swal.fire({
                                  icon: "error",
                                  text: "Please select at least one color",
                                })
                                return
                              }
                              setItems()
                            }}
                            className="px-3 py-1 rounded items-center gap-1 text-xs h-8 w-14 mt-4 bg-gray-200"
                          >
                            Add
                          </button>
                        )}
                      </div>
                    </>
                  )}
                  {effectivePricingMode != "STANDARD" && (
                    <div className="grid grid-cols-12 gap-3 ">
                      <div className={`col-span-8 w-full h-[280px]`}>
                        <div className={`relative overflow-y-auto py-1 h-full`}>
                          <table className="w-full border-collapse table-fixed">
                            <thead className="bg-gray-200 text-gray-900 sticky top-0 header">
                              <tr>
                                <th className={`w-10 px-2 py-2 text-center font-medium text-[12px] `}>S.No</th>
                                <th className={`w-16 px-2 py-2 text-center font-medium text-[12px] `}>Size Name</th>
                                {effectivePricingMode == "SIZE_COLOR" && (
                                  <th className={`w-20 px-2 py-2 text-center font-medium text-[12px] `}>Color Name</th>
                                )}
                                <th className={`w-20 px-2 py-2 text-center font-medium text-[12px] `}>Barcode</th>
                                <th className={`w-36 px-2 py-1 text-center font-medium text-[12px] `}>
                                  <div className="flex flex-col items-center leading-tight">
                                    <span>Sku</span>
                                    <label className="flex items-center gap-1 text-[9px] font-normal cursor-pointer text-gray-600">
                                      <input
                                        type="checkbox"
                                        checked={isSameAsBarcode}
                                        onChange={(e) => setIsSameAsBarcode(e.target.checked)}
                                        className="w-2.5 h-2.5"
                                      />
                                      <span>Same as Barcode</span>
                                    </label>
                                  </div>
                                </th>
                                <th className={`w-28 px-2 py-1 text-center font-medium text-[12px] `}>
                                  <div className="flex flex-col items-center leading-tight">
                                    <span>Sales Price <span className="text-red-500">*</span></span>
                                    <label className="flex items-center gap-1 text-[9px] font-normal cursor-pointer text-gray-600 mt-1">
                                      <input
                                        type="checkbox"
                                        checked={isSameSalesPrice}
                                        onChange={(e) => setIsSameSalesPrice(e.target.checked)}
                                        className="w-2.5 h-2.5"
                                      />
                                      <span>Same for All</span>
                                    </label>
                                    {isSameSalesPrice && (
                                      <input
                                        type="number"
                                        min="0"
                                        className="w-full mt-1 px-1 py-0.5 text-xs border rounded text-right font-normal focus:ring-1 focus:ring-blue-500"
                                        placeholder="Price"
                                        value={commonSalesPrice}
                                        onChange={(e) => setCommonSalesPrice(e.target.value)}
                                        disabled={readOnly}
                                      />
                                    )}
                                  </div>
                                </th>
                                <th className={`w-28 px-2 py-1 text-center font-medium text-[12px] `}>
                                  <div className="flex flex-col items-center leading-tight">
                                    <span>Purchase Price <span className="text-red-500">*</span></span>
                                    <label className="flex items-center gap-1 text-[9px] font-normal cursor-pointer text-gray-600 mt-1">
                                      <input
                                        type="checkbox"
                                        checked={isSamePurchasePrice}
                                        onChange={(e) => setIsSamePurchasePrice(e.target.checked)}
                                        className="w-2.5 h-2.5"
                                      />
                                      <span>Same for All</span>
                                    </label>
                                    {isSamePurchasePrice && (
                                      <input
                                        type="number"
                                        min="0"
                                        className="w-full mt-1 px-1 py-0.5 text-xs border rounded text-right font-normal focus:ring-1 focus:ring-blue-500"
                                        placeholder="Price"
                                        value={commonPurchasePrice}
                                        onChange={(e) => setCommonPurchasePrice(e.target.value)}
                                        disabled={readOnly}
                                      />
                                    )}
                                  </div>
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {itemPriceList.map((item, index) => (
                                <tr
                                  key={index}
                                  onContextMenu={(e) => {
                                    if (!readOnly) {
                                      handleRightSubGridClick(e, index, "notes");
                                    }
                                  }}
                                >
                                  <td className="border border-gray-200 w-10 px-1 py-1 text-center text-xs ">{index + 1}</td>
                                  <td className="border border-gray-200 w-16 px-1 py-1 text-left text-xs">
                                    {findFromList(item?.sizeId, sizeData?.data, "name")}
                                  </td>
                                  {effectivePricingMode == "SIZE_COLOR" && (
                                    <td className="border border-gray-200 w-20 px-1 py-1 text-left text-xs">
                                      {findFromList(item?.colorId, colorData?.data, "name")}
                                    </td>
                                  )}
                                  <td className="border border-gray-200 w-20 px-1 py-1 text-center">
                                    <input
                                      type="text"
                                      className="text-center rounded w-full px-1 py-1 text-xs border-none focus:ring-0 uppercase"
                                      value={item?.ItemBarcodes?.[0]?.barcode || ""}
                                      disabled={true}
                                      onChange={e => {
                                        const val = e.target.value.toUpperCase();
                                        setItemPriceList(prev => {
                                          const updated = structuredClone(prev);
                                          if (!updated[index].ItemBarcodes || updated[index].ItemBarcodes.length === 0) {
                                            updated[index].ItemBarcodes = [{ barcode: val, barcodeType: "REGULAR", active: true }];
                                          } else {
                                            updated[index].ItemBarcodes[0].barcode = val;
                                          }
                                          return updated;
                                        });
                                      }}
                                    />
                                  </td>
                                  <td className="border border-gray-200 w-36 px-1 py-1 text-left text-xs">
                                    <div className="flex items-center gap-1">
                                      {isSameAsBarcode && (item?.ItemBarcodes?.[0]?.barcode || item?.barcode) ? (
                                        <span className="flex-1 text-right pr-2 italic text-gray-400 truncate select-none">
                                          {item.sku}
                                        </span>
                                      ) : (
                                        <input
                                          type="text"
                                          min="0"
                                          rows={1}
                                          onFocus={e => e.target.select()}
                                          className="text-right rounded w-full px-1 py-1 text-xs border-none focus:ring-0"
                                          value={item.sku}
                                          disabled={readOnly || isLegacyItem}
                                          onChange={e => handleInputChange(e.target.value, index, "sku")}
                                          onBlur={e => handleInputChange(e.target.value, index, "sku")}
                                        />
                                      )}
                                    </div>
                                  </td>
                                  <td className="border border-gray-200 w-16 px-1 py-1 text-left text-xs">
                                    <input
                                      type="text"
                                      min="0"
                                      rows={1}
                                      onFocus={e => e.target.select()}
                                      className="text-right rounded w-full px-1 py-1 text-xs"
                                      value={item.salesPrice}
                                      disabled={readOnly || isLegacyItem || isSameSalesPrice}
                                      onChange={e => handleInputChange(e.target.value, index, "salesPrice")}
                                      onBlur={e => handleInputChange(e.target.value, index, "salesPrice")}
                                    />
                                  </td>
                                  <td className="border border-gray-200 w-16 px-1 py-1 text-left text-xs">
                                    <input
                                      type="text"
                                      min="0"
                                      rows={1}
                                      onFocus={e => e.target.select()}
                                      className="text-right rounded w-full px-1 py-1 text-xs"
                                      value={item.purchasePrice}
                                      disabled={readOnly || isLegacyItem || isSamePurchasePrice}
                                      onChange={e => handleInputChange(e.target.value, index, "purchasePrice")}
                                      onBlur={e => handleInputChange(e.target.value, index, "purchasePrice")}
                                    />
                                  </td>
                                  {/* <td className="border border-gray-200 px-2 py-1 text-xs">
                                    <button
                                      type="button"
                                      onClick={() => setGridIndex((prev) => (prev === index ? null : index))}
                                      className={`w-full rounded-md border px-2 py-1 text-left ${gridIndex === index ? "border-indigo-400 bg-indigo-50 text-indigo-700" : "border-gray-200 bg-gray-50 text-gray-700"}`}
                                    >
                                      {getLowStockSummary(item)}
                                    </button>
                                  </td> */}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {contextMenu && (
                        <div
                          style={{
                            position: "absolute",
                            top: `${contextMenu.mouseY - 40}px`,
                            left: `${contextMenu.mouseX - 80}px`,
                            boxShadow: "0px 0px 5px rgba(0,0,0,0.3)",
                            padding: "8px",
                            borderRadius: "4px",
                            zIndex: 1000,
                          }}
                          className="bg-gray-100"
                          onMouseLeave={handleCloseContextMenu}
                        >
                          <div className="flex flex-col gap-1">
                            <button
                              className=" text-black text-[12px] text-left rounded px-1"
                              onClick={() => {
                                handleDeleteRow(contextMenu.rowId);
                                handleCloseContextMenu();
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      )}
                      {/* <div className="col-span-4 h-[280px] min-h-0">
                        {itemPriceList[gridIndex] ? (
                          <LocationStockEditor
                            rows={itemPriceList[gridIndex]?.MinimumStockQty || []}
                            onChange={(rows) => handleMinimumStockRowsChange(gridIndex, rows)}
                            locationOptions={id ? storeOptions : storeOptions?.filter((i) => i.active)}
                            readOnly={readOnly}
                            title={`Stock Alerts${effectivePricingMode == "SIZE_COLOR"
                              ? ` - ${findFromList(itemPriceList[gridIndex]?.sizeId, sizeData?.data, "name")} / ${findFromList(itemPriceList[gridIndex]?.colorId, colorData?.data, "name")}`
                              : ` - ${findFromList(itemPriceList[gridIndex]?.sizeId, sizeData?.data, "name")}`
                              }`}
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-gray-300 bg-gray-50 px-4 text-center text-xs text-gray-500">
                            Select a row to edit location-wise stock alerts.
                          </div>
                        )}
                      </div> */}
                    </div>
                  )}
                </div>
              </fieldset>
            </div>
          </fieldset>
        </div>
      </div>
    </div>
  );

  if (deleteId) {
    const childCount = childRecord ?? 0;
    const isLoadingRecord = isSingleFetching || isSingleLoading;

    const handleConfirmDelete = async () => {
      try {
        const res = await removeData(deleteId).unwrap();
        if (res?.statusCode === 1) {
          Swal.fire({
            title: res?.data?.message || "Cannot delete: child records exist",
            icon: "error",
          });
          return;
        }
        Swal.fire({
          title: "Deleted Successfully",
          icon: "success",
        });
        onSuccess?.();
      } catch (err) {
        Swal.fire({
          title: err?.data?.message || "Failed to delete item",
          icon: "error",
        });
      }
    };

    return (
      <div className="h-full flex flex-col bg-gray-200">
        <div className="border-b py-2 px-4 mx-3 flex mt-4 justify-between items-center sticky top-0 z-10 bg-white">
          <h2 className="text-lg px-2 py-0.5 font-semibold text-gray-800">Delete Item</h2>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 bg-white mx-3 mt-3 rounded">
          {isLoadingRecord ? (
            <p className="text-xs text-gray-400">Checking records...</p>
          ) : childCount > 0 ? (
            <>
              <div className="flex flex-col items-center gap-2">
                <svg className="w-10 h-10 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                </svg>
                <p className="text-sm font-semibold text-red-600">Cannot Delete</p>
                <p className="text-xs text-gray-600 text-center">
                  <span className="font-semibold">"{deleteLabel}"</span> has{" "}
                  <span className="font-semibold text-red-600">{childCount} linked record{childCount > 1 ? "s" : ""}</span>.
                  Remove them first before deleting this Item.
                </p>
              </div>
              <button type="button" onClick={onClose}
                className="px-4 py-1.5 text-xs border border-gray-400 text-gray-600 hover:bg-gray-100 rounded">
                Close
              </button>
            </>
          ) : (
            <>
              <p className="text-sm text-gray-700 text-center">
                Are you sure you want to delete{" "}
                <span className="font-semibold">"{deleteLabel}"</span>?
              </p>
              <div className="flex gap-3">
                <button type="button" onClick={onClose}
                  className="px-4 py-1.5 text-xs border border-gray-400 text-gray-600 hover:bg-gray-100 rounded">
                  Cancel
                </button>
                <button type="button" onClick={handleConfirmDelete}
                  className="px-4 py-1.5 text-xs bg-red-600 text-white hover:bg-red-700 rounded">
                  Delete
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  if (onSuccess) {
    return (
      <div onKeyDown={handleKeyDown} className="h-full">
        {formBody}
      </div>
    );
  }

  return (
    <MasterPageLayout
      title="Item Master"
      addButtonLabel="+ Add New Item"
      onAdd={() => {
        setForm(true);
        onNew();
      }}
      onKeyDown={handleKeyDown}
      titleClassName="text-xl font-bold font-segoe text-gray-800"
    >
      <Reports
        columns={columns}
        data={allData?.data || []}
        onView={handleView}
        onEdit={handleEdit}
        onDelete={handleDelete}
        printData={handlePrintReport}
        itemsPerPage={15}
        enableExcel={true}
      />

      {form && (
        <Modal
          isOpen={form}
          form={form}
          widthClass={"w-[90%] h-[95%]"}
          onClose={() => {
            setForm(false);
            resetPriceSyncState();
          }}
        >
          {formBody}
          {false && <>
            <div className="h-full flex flex-col bg-gray-200">
              <div className="border-b py-2 px-4 mt-4 mx-3 flex justify-between items-center sticky top-0 z-10 bg-white">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg px-2 py-0.5 font-semibold text-gray-800">
                    {id
                      ? !readOnly
                        ? "Edit Item"
                        : "Item Master"
                      : "Add New Item"}
                  </h2>
                </div>
                <div className="flex gap-2">
                  <div>
                    {readOnly && (
                      <button
                        type="button"
                        onClick={() => {
                          setForm(false);
                          setSearchValue("");
                          setId(false);
                        }}
                        className="px-3 py-1 text-red-600 hover:bg-red-600 hover:text-white border border-red-600 text-xs rounded"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => {
                          saveData("close")
                        }}
                        className="px-3 py-1 hover:bg-blue-600 hover:text-white rounded text-blue-600 
                  border border-blue-600 flex items-center gap-1 text-xs disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-blue-600"
                      >
                        <Check size={14} />
                        {id ? "Update" : "Save & close"}
                      </button>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {(!readOnly && !id) && (
                      <button
                        type="button"
                        onClick={() => {
                          saveData("new")
                        }}

                        className="px-3 py-1 hover:bg-green-600 hover:text-white rounded text-green-600 
                  border border-green-600 flex items-center gap-1 text-xs disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-green-600"
                      >
                        <Check size={14} />
                        {"Save & New"}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-auto p-3">
                <div ref={formRef} className="bg-gray-50 p-2 rounded-lg h-full space-y-4">

                  <fieldset className="border border-gray-300 rounded-lg p-2 bg-white h-full">
                    <legend className="px-2 text-sm font-semibold text-gray-700">
                      {isLegacyItem ? "Legacy Item Information" : "Item Information"}
                    </legend>

                    <div className="grid grid-cols-12 gap-4 ">



                      <div className="col-span-4">
                        <TextInputNew1
                          name="Item Name"
                          value={name}
                          setValue={handleNameChange}
                          required
                          readOnly={readOnly}
                          disabled={childRecord > 0}
                          ref={firstInputFocus}
                        />
                      </div>

                      {isLegacyItem && (
                        <div className="col-span-2">
                          <TextInputNew1
                            name="Item Mode"
                            value="LEGACY"
                            readOnly={true}
                            disabled={true}
                          />
                        </div>
                      )}

                      <div className="col-span-2">
                        <TextInputNew1
                          name="Item Code"
                          value={code}
                          setValue={setCode}
                          readOnly={readOnly}
                          disabled={childRecord > 0}
                          required={true}
                          max={4}

                        />
                      </div>






                      <div className="col-span-1">
                        <DropdownInputNew
                          name="HSN"
                          options={hsnData?.data?.filter(item => id || item.active).map(item => ({
                            show: item?.country?.name ? `${item.name} (${item.country.name})` : item.name,
                            value: item.id,
                            _count: item?._count
                          }))}
                          value={hsnId}
                          setValue={setHsnId}
                          required
                          readOnly={readOnly}
                          disabled={childRecord > 0}
                          addNewLabel="+ Add New HSN"
                          childComponent={HsnMaster}
                          addNewModalWidth="w-[45%] h-[400px]"
                          searchable={true}
                        />
                      </div>

                      {AccessItemsColums?.sectionType && (
                        <>
                          <div className="col-span-2">
                            <DropdownInputNew
                              name="Section Type"
                              options={dropDownListObject(
                                id ? sectionData?.data : sectionData?.data?.filter(item => item.active),
                                "name",
                                "id"
                              )}
                              value={sectionId}
                              setValue={setSectionId}
                              required
                              readOnly={readOnly}
                              disabled={childRecord > 0}
                            />
                          </div>

                        </>
                      )}



                      <div className="col-span-2">
                        <DropdownInputNew
                          name="Item Category"
                          options={dropDownListObject(
                            id ? itemCategoryData?.data : itemCategoryData?.data?.filter(item => item.active),
                            "name",
                            "id"
                          )}
                          value={mainCategory}
                          setValue={setMainCategory}
                          required
                          readOnly={readOnly}
                          disabled={childRecord > 0}
                          addNewLabel="+ Add New Category"
                          childComponent={ItemCategroyMaster}
                          addNewModalWidth="w-[45%] h-[400px]"
                          searchable={true}
                        />
                      </div>
                      {Object.keys(fields).map((key) => (
                        <div
                          key={key}
                          className={`${key.toLowerCase() === "description"
                            ? "col-span-4"
                            : "col-span-2"
                            }`}
                        >
                          <TextInputNew1
                            name={capitalizeFirstLetter(key)}
                            value={fields[key]}
                            setValue={(val) =>
                              setFields((prev) => ({
                                ...prev,
                                [key]: val,
                              }))
                            }
                            width="w-full px-2"
                          />
                        </div>
                      ))}
                      <div className="col-span-1 ">
                        <ToggleButton name="Status" options={statusDropdown} value={active} setActive={setActive} required={true} readOnly={readOnly} />
                      </div>


                      <fieldset className="col-span-12 border border-gray-300 rounded-lg h-[380px]">
                        <legend className="px-2 text-sm font-semibold text-gray-700">
                          {isLegacyItem ? "Legacy Pricing Information" : "Pricing Information"}
                        </legend>

                        <div>
                          <div className="grid grid-cols-12 gap-4 px-2">
                            {effectivePricingMode == "STANDARD" && (
                              <>
                                <div className="col-span-2">
                                  <TextInputNew1
                                    name="Barcode"
                                    value={barcode}
                                    setValue={setBarcode}
                                    readOnly={readOnly}
                                    disabled={childRecord > 0}
                                    required={true}
                                  />
                                </div>
                                <div className="col-span-2">
                                  <TextInputNew1
                                    name="Sku"
                                    value={sku}
                                    setValue={setSku}
                                    readOnly={readOnly}
                                    disabled={childRecord > 0}
                                    required={true}
                                  />
                                </div>
                                <div className="col-span-2">
                                  <TextInputNew1
                                    name="Sales Price"
                                    value={salesPrice}
                                    setValue={setSalesPrice}
                                    readOnly={readOnly}
                                    disabled={childRecord > 0}
                                    required={true}
                                  />
                                </div>

                                <div className="col-span-3 mt-5">
                                  <button
                                    type="button"
                                    onClick={() => setGridIndex((prev) => (prev === 0 ? null : 0))}
                                    className="w-full rounded-md border border-indigo-200 bg-indigo-50 px-3 py-2 text-left text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                                  >
                                    Stock Alerts: {getLowStockSummary(itemPriceList?.[0])}
                                  </button>
                                </div>
                              </>
                            )}

                            {(effectivePricingMode == "SIZE" || effectivePricingMode == "SIZE_COLOR") && (
                              <div className="col-span-3">
                                <div className="flex items-end gap-1">
                                  <div className="flex-1">
                                    <MultiSelectDropdownNew
                                      name="Sizes"
                                      required={true}
                                      disabled={readOnly || isLegacyItem}
                                      options={multiSelectOption(id ? sizeData?.data : sizeData?.data?.filter(i => i.active) || [], "name", "id")}
                                      selected={sizeList}
                                      setSelected={(value) => {
                                        setSizeList(value)
                                      }}
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setShowSizeModal(true)}
                                    className="mb-1 p-1.5 bg-indigo-50 text-indigo-600 rounded-md hover:bg-indigo-100 border border-indigo-200"
                                    title="Add New Size"
                                  >
                                    <Plus size={16} />
                                  </button>
                                </div>
                              </div>
                            )}

                            {(effectivePricingMode == "SIZE_COLOR") && (
                              <div className="col-span-3">
                                <div className="flex items-end gap-1">
                                  <div className="flex-1">
                                    <MultiSelectDropdownNew
                                      name="Colors"
                                      required={true}
                                      disabled={readOnly || isLegacyItem}
                                      options={multiSelectOption(id ? colorData?.data : colorData?.data?.filter(i => i.active) || [], "name", "id")}
                                      selected={colorList}
                                      setSelected={(value) => {
                                        setColorList(value)
                                      }}
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setShowColorModal(true)}
                                    className="mb-1 p-1.5 bg-indigo-50 text-indigo-600 rounded-md hover:bg-indigo-100 border border-indigo-200"
                                    title="Add New Color"
                                  >
                                    <Plus size={16} />
                                  </button>
                                </div>
                              </div>
                            )}
                            {(effectivePricingMode == "SIZE" || effectivePricingMode == "SIZE_COLOR") && (
                              <button
                                type="button"
                                onClick={() => {
                                  setItems()
                                }}
                                className="px-3 py-1 rounded items-center gap-1 text-xs h-8 w-14 mt-4 bg-gray-200"
                              >
                                Add
                              </button>
                            )}
                          </div>

                          {effectivePricingMode == "STANDARD" && gridIndex === 0 && itemPriceList[0] && (
                            <div className="px-2 pt-3 h-[280px] min-h-0">
                              <LocationStockEditor
                                rows={itemPriceList[0]?.MinimumStockQty || []}
                                onChange={(rows) => handleMinimumStockRowsChange(0, rows)}
                                locationOptions={id ? storeOptions : storeOptions?.filter((i) => i.active)}
                                readOnly={readOnly}
                                title="Stock Alerts"
                              />
                            </div>
                          )}

                          {effectivePricingMode != "STANDARD" && (
                            <>
                              <div className="grid grid-cols-12 gap-3 ">
                                <div className={`col-span-8 w-full ${Object.keys(fields).length > 1 ? " h-[280px]" : " h-[280px]"} `}>
                                  <div className={`relative overflow-y-auto py-1 h-full`}>
                                    <table className="w-full border-collapse table-fixed">
                                      <thead className="bg-gray-200 text-gray-900 sticky top-0 header">
                                        <tr>
                                          <th className={`w-10 px-2 py-2 text-center font-medium text-[12px] `}>S.No</th>
                                          <th className={`w-16 px-2 py-2 text-center font-medium text-[12px] `}>Size Name</th>
                                          {effectivePricingMode == "SIZE_COLOR" && (
                                            <th className={`w-20 px-2 py-2 text-center font-medium text-[12px] `}>Color Name</th>
                                          )}
                                          <th className={`w-20 px-2 py-2 text-center font-medium text-[12px] `}>Barcode</th>
                                          <th className={`w-16 px-2 py-2 text-center font-medium text-[12px] `}>Sku</th>
                                          <th className={`w-16 px-2 py-2 text-center font-medium text-[12px] `}>Sales Price</th>
                                          <th className={`w-16 px-2 py-2 text-center font-medium text-[12px] `}>Offer Price</th>
                                          {/* <th className={`w-24 px-2 py-2 text-center font-medium text-[12px] `}>Stock Alerts</th> */}
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {itemPriceList.map((item, index) => (
                                          <tr
                                            key={index}
                                            onContextMenu={(e) => {
                                              if (!readOnly) {
                                                handleRightSubGridClick(e, index, "notes");
                                              }
                                            }}
                                          >
                                            <td className="border border-gray-200 w-10 px-1 py-1 text-center text-xs ">{index + 1}</td>
                                            <td className="border border-gray-200 w-16 px-1 py-1 text-left text-xs">
                                              {findFromList(item?.sizeId, sizeData?.data, "name")}
                                            </td>
                                            {effectivePricingMode == "SIZE_COLOR" && (
                                              <td className="border border-gray-200 w-20 px-1 py-1 text-left text-xs">
                                                {findFromList(item?.colorId, colorData?.data, "name")}
                                              </td>
                                            )}
                                            <td className="border border-gray-200 w-20 px-1 py-1 text-left text-xs">
                                              <input
                                                type="text"
                                                min="0"
                                                rows={1}
                                                onFocus={e => e.target.select()}
                                                className="text-right rounded w-full px-1 py-1 text-xs"
                                                value={item.barcode}
                                                disabled={readOnly || isLegacyItem}
                                                onChange={e => handleInputChange(e.target.value, index, "barcode")}
                                                onBlur={e => handleInputChange(e.target.value, index, "barcode")}
                                              />
                                            </td>
                                            <td className="border border-gray-200 w-16 px-1 py-1 text-left text-xs">
                                              <input
                                                type="text"
                                                min="0"
                                                rows={1}
                                                onFocus={e => e.target.select()}
                                                className="text-right rounded w-full px-1 py-1 text-xs"
                                                value={item.sku}
                                                disabled={readOnly || isLegacyItem}
                                                onChange={e => handleInputChange(e.target.value, index, "sku")}
                                                onBlur={e => handleInputChange(e.target.value, index, "sku")}
                                              />
                                            </td>
                                            <td className="border border-gray-200 w-16 px-1 py-1 text-left text-xs">
                                              <input
                                                type="text"
                                                min="0"
                                                rows={1}
                                                onFocus={e => e.target.select()}
                                                className="text-right rounded w-full px-1 py-1 text-xs"
                                                value={item.salesPrice}
                                                disabled={readOnly || isLegacyItem}
                                                onChange={e => handleInputChange(e.target.value, index, "salesPrice")}
                                                onBlur={e => handleInputChange(e.target.value, index, "salesPrice")}
                                              />
                                            </td>
                                            <td className="border border-gray-200 w-16 px-1 py-1 text-left text-xs">
                                              <input
                                                type="text"
                                                min="0"
                                                rows={1}
                                                onFocus={e => e.target.select()}
                                                className="text-right rounded w-full px-1 py-1 text-xs"
                                                value={item.offerPrice}
                                                disabled={readOnly || isLegacyItem}
                                                onChange={e => handleInputChange(e.target.value, index, "offerPrice")}
                                                onBlur={e => handleInputChange(e.target.value, index, "offerPrice")}
                                              />
                                            </td>
                                            {/* <td className="border border-gray-200 px-2 py-1 text-xs">
                                              <button
                                                type="button"
                                                onClick={() => setGridIndex((prev) => (prev === index ? null : index))}
                                                className={`w-full rounded-md border px-2 py-1 text-left ${gridIndex === index ? "border-indigo-400 bg-indigo-50 text-indigo-700" : "border-gray-200 bg-gray-50 text-gray-700"}`}
                                              >
                                                {getLowStockSummary(item)}
                                              </button>
                                            </td> */}
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                                {contextMenu && (
                                  <div
                                    style={{
                                      position: "absolute",
                                      top: `${contextMenu.mouseY - 40}px`,
                                      left: `${contextMenu.mouseX - 80}px`,
                                      boxShadow: "0px 0px 5px rgba(0,0,0,0.3)",
                                      padding: "8px",
                                      borderRadius: "4px",
                                      zIndex: 1000,
                                    }}
                                    className="bg-gray-100"
                                    onMouseLeave={handleCloseContextMenu}
                                  >
                                    <div className="flex flex-col gap-1">
                                      <button
                                        className=" text-black text-[12px] text-left rounded px-1"
                                        onClick={() => {
                                          handleDeleteRow(contextMenu.rowId);
                                          handleCloseContextMenu();
                                        }}
                                      >
                                        Delete
                                      </button>
                                    </div>
                                  </div>
                                )}
                                {/* 
                                <div className="col-span-4 h-[280px] min-h-0">
                                  {itemPriceList[gridIndex] ? (
                                    <LocationStockEditor
                                      rows={itemPriceList[gridIndex]?.MinimumStockQty || []}
                                      onChange={(rows) => handleMinimumStockRowsChange(gridIndex, rows)}
                                      locationOptions={id ? storeOptions : storeOptions?.filter((i) => i.active)}
                                      readOnly={readOnly}
                                      title={`Stock Alerts${effectivePricingMode == "SIZE_COLOR"
                                        ? ` - ${findFromList(itemPriceList[gridIndex]?.sizeId, sizeData?.data, "name")} / ${findFromList(itemPriceList[gridIndex]?.colorId, colorData?.data, "name")}`
                                        : ` - ${findFromList(itemPriceList[gridIndex]?.sizeId, sizeData?.data, "name")}`
                                        }`}
                                    />
                                  ) : (
                                    <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-gray-300 bg-gray-50 px-4 text-center text-xs text-gray-500">
                                      Select a row to edit location-wise stock alerts.
                                    </div>
                                  )}
                                </div> */}
                              </div>
                            </>
                          )}
                        </div>

                      </fieldset>



                    </div>

                  </fieldset>

                </div>
              </div>











            </div>
          </>}
        </Modal >
      )}

      {showSizeModal && (
        <QuickAddSizeModal
          isOpen={showSizeModal}
          onClose={() => setShowSizeModal(false)}
          onCreated={(newSize) => {
            setSizeList((prev) => [...prev, { value: newSize.id, label: newSize.name }]);
          }}
        />
      )}

      {showColorModal && (
        <QuickAddColorModal
          isOpen={showColorModal}
          onClose={() => setShowColorModal(false)}
          onCreated={(newColor) => {
            setColorList((prev) => [...prev, { value: newColor.id, label: newColor.name }]);
          }}
        />
      )}

      {isPrintModalOpen && (
        <ItemBarcodePrintModal
          isOpen={isPrintModalOpen}
          onClose={() => {
            setIsPrintModalOpen(false);
            setPrintId("");
          }}
          item={printItemData?.data}
          sizeData={sizeData}
          colorData={colorData}
        />
      )}
    </MasterPageLayout>

  );
}
