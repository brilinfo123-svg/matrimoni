declare module "paytmchecksum" {
    interface PaytmChecksumStatic {
      generateSignature(
        params: string,
        key: string
      ): Promise<string>;
  
      verifySignature(
        params: string,
        key: string,
        checksum: string
      ): Promise<boolean>;
    }
  
    const PaytmChecksum: PaytmChecksumStatic;
  
    export default PaytmChecksum;
  }  